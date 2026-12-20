/* deep-local-85: Observation-only shadow occluder selection, verbatim
   from core. Sole app caller is updateShadowUniforms
   (@world:observation-marked); Simulation never loads this file
   (simulation manifest excludes it). shadowCanReach/pointShadowFactor
   stay core: the point factor is read in both worlds. */
(function (root) {
  'use strict';
  root.UniverseEnv._registerObservation(function (core) {
  var num = core.num, clamp = core.clamp, vnorm = core.vnorm,
      vsub = core.vsub, SUN_RADIUS_KM = core.SUN_RADIUS_KM,
      shadowCanReach = core.shadowCanReach;

/* Active occluders for one drawn body, from its family candidates
 * (parent, moons, siblings — interplanetary shadows cannot occur:
 * every planet's umbra cone is far shorter than the closest approach
 * to any other planet; Jupiter's 87M km cone vs >=600M km to Saturn,
 * Venus's 0.95M km vs >=38M km to Earth). Sorted by potential
 * obscuration (angular area ratio, capped) and truncated to `max`
 * (the shader array size). Returns the candidate objects themselves. */
/* Pooled potentials scratch (deep-local-94 perf audit): the sort
   comparator recomputed shadowPotential — two asin, two hypot and
   a vsub array — O(n log n) times per drawn body per frame, with
   the target's sun angle constant throughout. Potentials are now
   computed once per active candidate into a reused Float64Array
   and insertion-sorted descending (stable for ties, matching
   Array.sort; potentials of reachable candidates are never NaN —
   a NaN centre/radius fails shadowCanReach). */
var _potentials = new Float64Array(16);
function shadowOccludersFor(target, candidates, max) {
  var cap = Math.max(0, Math.floor(num(max, 4)));
  var active = [];
  for (var i = 0; i < candidates.length; i++) {
    var c = candidates[i];
    if (c === target || c.id === target.id) continue;
    if (shadowCanReach(c, target)) active.push(c);
  }
  if (active.length > 1) {
    if (_potentials.length < active.length) {
      _potentials = new Float64Array(active.length * 2);
    }
    for (var j = 0; j < active.length; j++) {
      _potentials[j] = shadowPotential(active[j], target);
    }
    for (var a = 1; a < active.length; a++) {
      var keyC = active[a], keyP = _potentials[a], b = a - 1;
      while (b >= 0 && _potentials[b] < keyP) {
        active[b + 1] = active[b];
        _potentials[b + 1] = _potentials[b];
        b--;
      }
      active[b + 1] = keyC;
      _potentials[b + 1] = keyP;
    }
  }
  if (active.length > cap) active.length = cap;
  return active;
}
function shadowPotential(occluder, target) {
  var dx = occluder.centreKm[0] - target.centreKm[0],
      dy = occluder.centreKm[1] - target.centreKm[1],
      dz = occluder.centreKm[2] - target.centreKm[2];
  var dOcc = Math.hypot(dx, dy, dz);
  var dSun = vnorm(target.centreKm);
  if (!(dSun > 0)) return 0;
  if (!(dOcc > 0)) return Infinity; /* ring entry: host centre == target centre; host shadow must never be capped out */
  var aOcc = Math.asin(clamp(occluder.radiusKm / dOcc, 0, 1));
  var aSun = Math.asin(clamp(SUN_RADIUS_KM / dSun, 0, 1));
  var ratio = aOcc / aSun;
  return ratio * ratio; /* uncapped: ordering only */
}

  return { shadowOccludersFor: shadowOccludersFor };
  });
})(typeof window !== 'undefined' ? window : globalThis);
