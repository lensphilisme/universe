/*
 * universe-surface-passes.js — traversal pruning for the three
 * surface render passes (atmosphere layer 2, celestial layer 1,
 * surface layer 0) in app.js renderSurfaceFrame().
 *
 * Why: three.js projectObject() recurses into every visible node's
 * children regardless of the camera's layer mask; the layer test
 * only gates whether a node is pushed to the render list / light
 * list. So the atmosphere pass (a sky dome, the star shell, a Sun
 * halo sprite and the physical-atmosphere mesh) and the celestial
 * pass (the borrowed Sun/planet globes plus their one directional
 * light) each walked the whole ~5k-node surface scene graph —
 * pad, vehicle, scenery — to draw a handful of objects. The
 * surface pass likewise walked the borrowed globes it never draws.
 *
 * What: for each pass, temporarily set visible=false on the roots
 * that cannot contribute to that pass, render, then restore the
 * exact previous visibility in a finally block. projectObject
 * prunes an invisible subtree in O(1), so the pass only visits
 * its contributors. Nothing is moved, reparented, relayered or
 * redrawn differently: same scene, same background/fog/environment,
 * same lights collected, same render-list contents and order,
 * same clear behaviour. Visibility is restored synchronously
 * before renderSurfaceFrame returns, so authored animation and
 * the scene-LOD restore/re-hide cycle (which own visibility
 * between frames) never observe the prune.
 *
 * Contributor sets (verified by grep over every module that adds
 * to the surface scene, and by report() below, which lists every
 * layer-1/2 node's path so a drive can prove none hides inside a
 * pruned subtree):
 *   layer 2: sky dome, star shell (+ its bins/Milky Way children,
 *     mask copied from the shell root), Sun halo sprite — all
 *     direct children of the surface group — and the continuous
 *     physical-atmosphere mesh, also a direct group child.
 *   layer 1: the borrowed globe subtrees (direct scene children,
 *     whole subtree set to layer 1 on borrow) and globeSun, the
 *     celestial directional light, a direct group child.
 *   layer 0: everything else, including all surface lights.
 * No other code sets layers 1/2 or multi-layer masks on surface
 * objects (the only layers.enable is the surface camera's).
 *
 * Fail-open guards, so a future layer change degrades to the old
 * full traversal instead of a missing sky:
 *   - no group, or group not a scene child: no prune at all;
 *   - atmosphere pass prunes only if a known layer-2 root exists;
 *   - celestial pass prunes only if globeSun exists on layer 1;
 *   - a direct group child that itself carries the pass layer bit
 *     is never hidden, listed or not;
 *   - the surface pass only hides roots with no layer-0 bit.
 * Unknown scene children (neither group nor borrowed) are never
 * hidden; they stay visited, exactly as before.
 *
 * Classic script, no dependencies. In the browser it attaches
 * window.UniverseSurfacePasses; in Node it sets module.exports.
 * The logic is pure over plain {children, visible, layers:{mask}}
 * objects and unit tested with mocks.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseSurfacePasses = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  var LAYER_BIT = { surface: 1, celestial: 2, atmosphere: 4 };

  /* deep-local-106: a corrupt mask was returned raw — Symbol/BigInt
   * masks threw on the per-frame hideList bitwise tests, string
   * masks ('__proto__'/'constructor') poisoned census buckets
   * (lost count / "[object Object]1"-style string counts), and
   * NaN/float/negative masks bucketed under '0'/'1.9'/'-1'. THREE
   * layer masks are uint32; anything else reads as no layers
   * (fail-open: the root stays visited, exactly as a mask-0 root).
   * Sane masks 0..2^32-1 are bit-identical. */
  function maskOf(o) {
    var m = o && o.layers && o.layers.mask;
    return (typeof m === 'number' && Number.isFinite(m)) ? (m >>> 0) : 0;
  }
  /* Module-level (deep-local-94): hideList runs 3x per frame and
     built a fresh add closure per call. */
  /* deep-local-96 tranche C: only object/function roots are listed.
     A primitive in borrowed/group.children (corrupt ctx) used to be
     pushed, then prune()'s strict-mode visible=false threw mid-hide
     and the caller's catch dropped the handle — roots hidden before
     the throw stayed invisible. Real Object3D roots unaffected. */
  function addTo(hide, o) {
    if (o && (typeof o === 'object' || typeof o === 'function') &&
        o.visible !== false && hide.indexOf(o) < 0) hide.push(o);
  }
  function isDrawable(o) { return !!(o.isMesh || o.isLine || o.isPoints || o.isSprite); }

  /* deep-local-97 cyclic-graph bounds: every diagnostic walk below
     was plain recursion over children, so a cyclic/shared graph
     hung or overflowed the stack and a deep chain did the same.
     All walks are now iterative preorder (same visit order, same
     counts on a sane tree), each node counted once per walk
     (shared/cyclic re-encounters are skipped and counted), and
     each walk stops at MAX_WALK_NODES with the truncation counted
     instead of silently presenting a floor as a total. The cap is
     far above the real surface scene (~5k nodes, header above). */
  var MAX_WALK_NODES = 250000;
  function isNode(o) { return !!o && (typeof o === 'object' || typeof o === 'function'); }
  function kidsOf(o) { return Array.isArray(o.children) ? o.children : []; }
  function noteStats(out, truncated, sharedSkipped, invalidSkipped) {
    if (out && typeof out === 'object') {
      out.truncated = truncated; out.sharedSkipped = sharedSkipped;
      out.invalidSkipped = invalidSkipped;
    }
  }

  /* deep-local-102 census/visited scratch pooling: visitedCount,
     census and layeredPaths each allocated a fresh seen Set plus
     stack array(s) per call, and report() calls them per
     top-level child (breakdown) plus 6 visitedCounts, a layered
     walk and a total census — dozens of Sets retaining up to
     ~5k node refs each, per diagnostic. hideList likewise built
     an ancestor Set 3x per frame. One module scratch bundle is
     now clear-and-reused. Safety: every walk is synchronous and
     retains nothing past return (counts/paths are copied into
     fresh result objects), so sequential reuse cannot change a
     count; the only reentrancy route is a poison getter on a
     walked node re-entering a walk mid-flight, and a busy
     scratch then falls back to fresh allocations for the inner
     call, leaving the outer walk's seen/stack untouched.
     releaseWalk clears in a finally on every path (including a
     throwing getter), so the pooled Set never retains scene
     nodes between diagnostics and busy can never latch. */
  /* deep-local-103: layeredPaths also reuses visStack as its
     parallel depth stack plus a pooled path-name array (below),
     so it allocates no per-node entry/link objects. Retained
     array capacity is bounded: a walk that leaves (or, for
     layeredPaths, walked past) MAX_RETAINED_WALK_SLOTS drops the
     pooled arrays instead of keeping a pathological diagnostic's
     ~250k-slot capacity for the page's life. The real ~5k-node
     scene stays under the bound, so repeat diagnostics still
     allocate nothing. (The seen Set's cleared capacity is the
     deep-local-102 design, unchanged.) */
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

  /* Nodes projectObject() would visit under current visibility:
     it counts a node, then prunes the subtree if invisible.
     Optional `out` receives {truncated, sharedSkipped,
     invalidSkipped}; the numeric return is unchanged on a tree. */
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

  /* Full census of a subtree, visibility-aware where it matters.
     Drawables/lights are bucketed by exact layer mask. Extra
     fields truncated/sharedSkipped/invalidSkipped are 0 on a sane
     tree; every pre-existing field keeps its exact value. */
  function census(root, maxNodes) {
    var cap = (typeof maxNodes === 'number' && maxNodes >= 0)
      ? Math.min(maxNodes, MAX_WALK_NODES) : MAX_WALK_NODES;
    var c = {
      nodes: 0, visited: 0, matrixAuto: 0, castShadow: 0,
      drawables: {}, visibleDrawables: {}, lights: {}, layerNodes: {},
      truncated: 0, sharedSkipped: 0, invalidSkipped: 0
    };
    if (!isNode(root)) { if (root) c.invalidSkipped = 1; return c; }
    /* deep-local-101: parallel stacks instead of a {o,visAnc}
     * object per node (~5k allocations per census, and report()
     * censuses per top-level kid). Same preorder, same counts.
     * deep-local-102: seen/stacks are the pooled walk scratch. */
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

  /* Every node carrying a layer-1 or layer-2 bit, with its path
     from the scene root. The proof surface for pruning: each such
     node must sit under a kept root for its pass. Optional `out`
     receives the truncation counters; the array is unchanged on
     a sane tree. Path strings are built per node exactly as the
     recursive version built them. */
  var MAX_LAYERED_PATHS = 10000;
  function layeredPaths(scene, out) {
    var paths = [], truncated = 0, sharedSkipped = 0, invalidSkipped = 0;
    if (!isNode(scene)) { noteStats(out, 0, 0, scene ? 1 : 0); return paths; }
    /* deep-local-103: parallel pooled stacks instead of a
       {o,path} entry per child push plus a {name,parent} link
       per walked node (~2 transient objects/node, ~10k on the
       real scene per report) and a names array per layered hit.
       stack holds nodes, depths (the census visStack, cleared on
       acquire; walks never overlap except via the fresh-allocation
       reentrant fallback) holds each node's depth, and path[depth]
       holds the name read once when that ancestor was visited.
       Preorder DFS guarantees path[0..depth] are exactly the
       current node's ancestors when it is visited: intervening
       visits are inside an ancestor's subtree (deeper than that
       ancestor), and a sibling overwrites its own depth before
       its children are visited. The path string is materialised
       only for layered nodes (building it per node would make a
       deep chain quadratic); entries capped too — a deep
       all-layered chain's report text is inherently quadratic,
       so excess entries count as truncated. Visit order, getter
       order/count (mask, name, visible/drawable/light, children),
       and every counter are unchanged; the only allocations left
       are the returned paths array, its entry objects and their
       path strings. */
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
      /* deep-local-106: a huge node name was copied into every
       * layered descendant's path string (report text quadratic
       * in name length). Diagnostic only; breakdown() already
       * slices names to 60. Sane names are far under 256. */
      path[depth] = String(depth ? (o.name || o.type || '?') : (o.name || o.type || 'scene')).slice(0, 256);
      if (m & 6) {
        if (paths.length >= MAX_LAYERED_PATHS) truncated++;
        else {
          /* Trim stale deeper names from a previous branch, then
             join in place: no names array, same coercion. Later
             visits refill by depth before any descendant joins. */
          path.length = depth + 1;
          paths.push({ path: path.join(' > '), mask: m, visible: o.visible !== false, drawable: isDrawable(o), light: !!o.isLight });
        }
      }
      /* Inline kidsOf: its [] fallback was another per-node
         allocation for non-array children. */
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

  /* Roots to hide for one pass. Pure: reads visibility/masks,
     changes nothing. Returns [] when a guard fails open.
     Polish5: this runs 3x per rendered frame inside the measured
     submitMs. The old version built keep-set objects/arrays with
     filter/concat/forEach closures per pass; this is the same
     contributor logic as flat loops with one result array. Only
     currently-visible roots are ever listed, which is what lets
     prune() restore by setting visible=true (below). */
  function hideList(pass, ctx, out) {
    /* deep-local-96 tranche C: optional pooled `out` array, refilled
       in place (runs 3x per frame via prune). Every exit returns the
       same array, emptied first, so a fail-open pass can never leak
       the previous pass's roots. An `out` aliasing ctx.borrowed or
       group.children would corrupt the input mid-scan, so it falls
       back to a fresh array. No-out callers keep fresh-array
       semantics exactly. */
    /* Peek the input arrays first: an `out` aliasing one of them must
       be refused BEFORE clearing, or clearing would empty the input. */
    var groupKids = (ctx && ctx.group && Array.isArray(ctx.group.children))
      ? ctx.group.children : [];
    var borrowed = (ctx && Array.isArray(ctx.borrowed)) ? ctx.borrowed : [];
    var hide = (Array.isArray(out) && out !== groupKids && out !== borrowed)
      ? out : [];
    hide.length = 0;
    if (!ctx || !ctx.scene || !ctx.group) return hide;
    var _anc=ctx.group,_inScene=false,_ancWalk=acquireWalk(),_ancSeen=_ancWalk.seen; /* deep-local-102 pooled ancestor Set (3x/frame) */ try{var _ancSteps=0;while(_anc&&!_ancSeen.has(_anc)){/* deep-local-106: a 200k-deep parent chain was walked 3x per frame; real depth is ~3 (group under worldRoot under scene). Past 1024 ancestors fail open to full traversal. */if(++_ancSteps>1024)break;_ancSeen.add(_anc);if(_anc===ctx.scene){_inScene=true;break;}_anc=_anc.parent;}}finally{releaseWalk(_ancWalk);} /* deep-local-57 one-scene step 2: group sits under identity worldRoot, not scene-direct (step 1 silently disabled pruning); deep-local-97 parent cycle cannot hang the per-frame prune */
    if (!_inScene&&!(!ctx.group.parent&&(ctx.scene.children||[]).indexOf(ctx.group)>=0)) return hide; /* parentless harness nodes: legacy direct-child */
    var sky = ctx.sky || {};
    /* Non-array children/borrowed (corrupt ctx) already failed open
       to empty above instead of iterating a string's characters. */
    var i, o;
    /* deep-local-106: addTo dedupes by indexOf, so a corrupt
     * 100k-entry borrowed/groupKids array made hideList O(n^2)
     * 3x per frame. Scan at most 4096 roots per list (real group
     * kids are dozens, borrowed a handful); unscanned roots stay
     * visible — fail-open extra traversal, same image. */
    var borrowedN = Math.min(borrowed.length, 4096);
    var groupN = Math.min(groupKids.length, 4096);
    if (pass === 'atmosphere') {
      var dome = sky.dome, stars = sky.stars, halo = sky.sunHalo, atmoMesh = ctx.atmosphereMesh;
      if (!dome && !stars && !halo && !atmoMesh) return hide;
      /* deep-local-96: mirror the celestial guard — if every known
         layer-2 root lost its atmosphere bit (NaN/corrupt mask),
         fail open to full traversal instead of pruning for a pass
         that can draw none of them. Correct masks: unchanged. */
      if (!((dome && (maskOf(dome) & LAYER_BIT.atmosphere)) ||
            (stars && (maskOf(stars) & LAYER_BIT.atmosphere)) ||
            (halo && (maskOf(halo) & LAYER_BIT.atmosphere)) ||
            (atmoMesh && (maskOf(atmoMesh) & LAYER_BIT.atmosphere)))) return hide;
      for (i = 0; i < borrowedN; i++) addTo(hide, borrowed[i]);
      for (i = 0; i < groupN; i++) {
        o = groupKids[i];
        if (o === dome || o === stars || o === halo || o === atmoMesh) continue;
        if (maskOf(o) & LAYER_BIT.atmosphere) continue; // unlisted layer-2 root: keep
        addTo(hide, o);
      }
    } else if (pass === 'celestial') {
      var sun = sky.globeSun;
      if (!sun || !(maskOf(sun) & LAYER_BIT.celestial)) return hide;
      for (i = 0; i < groupN; i++) {
        o = groupKids[i];
        if (o === sun) continue;
        if (maskOf(o) & LAYER_BIT.celestial) continue; // unlisted layer-1 root: keep
        addTo(hide, o);
      }
    } else if (pass === 'surface') {
      for (i = 0; i < borrowedN; i++) {
        o = borrowed[i];
        if (o && !(maskOf(o) & LAYER_BIT.surface)) addTo(hide, o);
      }
      /* Unrolled: the roots array was a per-frame allocation. */
      if (sky.dome && !(maskOf(sky.dome) & LAYER_BIT.surface)) addTo(hide, sky.dome); // gained layer 0: it contributes, keep
      if (sky.stars && !(maskOf(sky.stars) & LAYER_BIT.surface)) addTo(hide, sky.stars);
      if (sky.sunHalo && !(maskOf(sky.sunHalo) & LAYER_BIT.surface)) addTo(hide, sky.sunHalo);
      if (ctx.atmosphereMesh && !(maskOf(ctx.atmosphereMesh) & LAYER_BIT.surface)) addTo(hide, ctx.atmosphereMesh);
      if (sky.globeSun && !(maskOf(sky.globeSun) & LAYER_BIT.surface)) addTo(hide, sky.globeSun);
    }
    return hide;
  }

  /* Hide the pass's non-contributors; returns an idempotent
     restore(). hideList only lists roots that are currently
     visible, so the exact previous visibility of every hidden
     root is "visible" — no per-root saved-pair array per pass.
     deep-local-96 tranche C: optional pooled `out` handle for the
     per-frame call site (3 passes/frame, restored synchronously in
     draw()'s finally, never retained): the handle object, its hide
     array and its restore closure are allocated once and reused, so
     steady state allocates nothing per pass. Safety rails:
       - a scratch still active (previous prune not restored, e.g. a
         nested call) is never clobbered: that call falls back to a
         fresh handle, so the outer hide list survives;
       - a frozen/non-object scratch falls back to a fresh handle;
       - if hiding throws midway (frozen root), already-hidden roots
         are rolled back and the scratch is released before the
         throw propagates — the old code left them invisible with
         no handle to restore.
     No-out callers keep the exact fresh-handle semantics. */
  function prune(pass, ctx, out) {
    var pooled = !!(out && typeof out === 'object' &&
      Object.isExtensible(out) && !out._active);
    var hide = hideList(pass, ctx,
      pooled ? (Array.isArray(out._hide) ? out._hide : (out._hide = [])) : undefined);
    /* hideList refused the scratch array (it aliased an input): adopt
       the fresh list it returned so restore walks the right roots. */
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
          /* deep-local-106: a throwing visible setter midway left
           * every not-yet-restored root invisible forever (done
           * already latched, retry a no-op) — the restore-side
           * mirror of the deep-local-96 hide rollback. Attempt
           * every root, then rethrow the first failure. */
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
        var firstErr = null; /* deep-local-106, as fresh restore */
        for (var j = h.length - 1; j >= 0; j--) {
          try { h[j].visible = true; } catch (e) { if (!firstErr) firstErr = e; }
        }
        if (firstErr) throw firstErr;
      };
    }
    return out;
  }

  /* Read-only diagnostic: census + per-pass visited counts before
     and (simulated, synchronously restored) after pruning. */
  function report(ctx) {
    if (!ctx || !ctx.scene) return { error: 'no scene' };
    var scene = ctx.scene;
    /* deep-local-97: breakdown censused EVERY child (group list
       only sliced to 25 after paying for all of them); a corrupt
       children array with 100k entries made report() itself the
       hang. At most MAX_BREAKDOWN children are censused, the rest
       counted in breakdownTruncated. Real scene/group child
       counts are far below the cap, so sane reports are exact. */
    var MAX_BREAKDOWN = 1024, breakdownTruncated = 0;
    function breakdown(kids) {
      var list = Array.isArray(kids) ? kids : [];
      if (list.length > MAX_BREAKDOWN) breakdownTruncated += list.length - MAX_BREAKDOWN;
      /* One node budget across the whole breakdown: shared
         subtrees repeated under many children cannot multiply
         report work past the cap. Sane children are disjoint and
         sum far below it, so their counts stay exact. */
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
