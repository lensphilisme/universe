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

  function maskOf(o) { return (o && o.layers && o.layers.mask) || 0; }
  function isDrawable(o) { return !!(o.isMesh || o.isLine || o.isPoints || o.isSprite); }

  /* Nodes projectObject() would visit under current visibility:
     it counts a node, then prunes the subtree if invisible. */
  function visitedCount(root) {
    if (!root) return 0;
    var n = 1;
    if (root.visible === false) return n;
    var kids = root.children || [];
    for (var i = 0; i < kids.length; i++) n += visitedCount(kids[i]);
    return n;
  }

  /* Full census of a subtree, visibility-aware where it matters.
     Drawables/lights are bucketed by exact layer mask. */
  function census(root) {
    var c = {
      nodes: 0, visited: 0, matrixAuto: 0, castShadow: 0,
      drawables: {}, visibleDrawables: {}, lights: {}, layerNodes: {}
    };
    (function walk(o, visAnc) {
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
      if (o.visible === false) return;
      var kids = o.children || [];
      for (var i = 0; i < kids.length; i++) walk(kids[i], vis);
    })(root, true);
    return c;
  }

  /* Every node carrying a layer-1 or layer-2 bit, with its path
     from the scene root. The proof surface for pruning: each such
     node must sit under a kept root for its pass. */
  function layeredPaths(scene) {
    var out = [];
    (function walk(o, path) {
      var m = maskOf(o);
      var here = path ? path + ' > ' + (o.name || o.type || '?') : (o.name || o.type || 'scene');
      if (m & 6) out.push({ path: here, mask: m, visible: o.visible !== false, drawable: isDrawable(o), light: !!o.isLight });
      var kids = o.children || [];
      for (var i = 0; i < kids.length; i++) walk(kids[i], here);
    })(scene, '');
    return out;
  }

  /* Roots to hide for one pass. Pure: reads visibility/masks,
     changes nothing. Returns [] when a guard fails open.
     Polish5: this runs 3x per rendered frame inside the measured
     submitMs. The old version built keep-set objects/arrays with
     filter/concat/forEach closures per pass; this is the same
     contributor logic as flat loops with one result array. Only
     currently-visible roots are ever listed, which is what lets
     prune() restore by setting visible=true (below). */
  function hideList(pass, ctx) {
    if (!ctx || !ctx.scene || !ctx.group) return [];
    if ((ctx.scene.children || []).indexOf(ctx.group) < 0) return [];
    var sky = ctx.sky || {};
    var groupKids = ctx.group.children || [];
    var borrowed = ctx.borrowed || [];
    var hide = [];
    var i, o;
    function add(o) { if (o && o.visible !== false && hide.indexOf(o) < 0) hide.push(o); }
    if (pass === 'atmosphere') {
      var dome = sky.dome, stars = sky.stars, halo = sky.sunHalo, atmoMesh = ctx.atmosphereMesh;
      if (!dome && !stars && !halo && !atmoMesh) return [];
      for (i = 0; i < borrowed.length; i++) add(borrowed[i]);
      for (i = 0; i < groupKids.length; i++) {
        o = groupKids[i];
        if (o === dome || o === stars || o === halo || o === atmoMesh) continue;
        if (maskOf(o) & LAYER_BIT.atmosphere) continue; // unlisted layer-2 root: keep
        add(o);
      }
    } else if (pass === 'celestial') {
      var sun = sky.globeSun;
      if (!sun || !(maskOf(sun) & LAYER_BIT.celestial)) return [];
      for (i = 0; i < groupKids.length; i++) {
        o = groupKids[i];
        if (o === sun) continue;
        if (maskOf(o) & LAYER_BIT.celestial) continue; // unlisted layer-1 root: keep
        add(o);
      }
    } else if (pass === 'surface') {
      for (i = 0; i < borrowed.length; i++) {
        o = borrowed[i];
        if (o && !(maskOf(o) & LAYER_BIT.surface)) add(o);
      }
      var roots = [sky.dome, sky.stars, sky.sunHalo, ctx.atmosphereMesh, sky.globeSun];
      for (i = 0; i < roots.length; i++) {
        o = roots[i];
        if (o && !(maskOf(o) & LAYER_BIT.surface)) add(o); // gained layer 0: it contributes, keep
      }
    }
    return hide;
  }

  /* Hide the pass's non-contributors; returns an idempotent
     restore(). hideList only lists roots that are currently
     visible, so the exact previous visibility of every hidden
     root is "visible" — no per-root saved-pair array per pass. */
  function prune(pass, ctx) {
    var hide = hideList(pass, ctx);
    for (var i = 0; i < hide.length; i++) hide[i].visible = false;
    var done = false;
    return {
      hidden: hide.length,
      restore: function () {
        if (done) return;
        done = true;
        for (var i = hide.length - 1; i >= 0; i--) hide[i].visible = true;
      }
    };
  }

  /* Read-only diagnostic: census + per-pass visited counts before
     and (simulated, synchronously restored) after pruning. */
  function report(ctx) {
    if (!ctx || !ctx.scene) return { error: 'no scene' };
    var scene = ctx.scene;
    function breakdown(kids) {
      return (kids || []).map(function (o) {
        var c = census(o);
        return {
          name: (o.name || o.type || '?').slice(0, 60), visible: o.visible !== false,
          mask: maskOf(o), nodes: c.nodes, visited: c.visited,
          matrixAuto: c.matrixAuto,
          drawables: c.drawables, lights: c.lights
        };
      }).sort(function (a, b) { return b.nodes - a.nodes; });
    }
    var passes = {};
    ['atmosphere', 'celestial', 'surface'].forEach(function (pass) {
      var before = visitedCount(scene);
      var p = prune(pass, ctx);
      var after = visitedCount(scene);
      p.restore();
      passes[pass] = { visitedBefore: before, visitedAfter: after, rootsHidden: p.hidden };
    });
    return {
      total: census(scene),
      sceneChildren: breakdown(scene.children),
      groupChildren: ctx.group ? breakdown(ctx.group.children).slice(0, 25) : [],
      groupChildCount: ctx.group ? (ctx.group.children || []).length : 0,
      layered: layeredPaths(scene),
      passes: passes,
      lastStats: ctx.lastStats || null
    };
  }

  return {
    LAYER_BIT: LAYER_BIT,
    visitedCount: visitedCount,
    census: census,
    layeredPaths: layeredPaths,
    hideList: hideList,
    prune: prune,
    report: report
  };
});
