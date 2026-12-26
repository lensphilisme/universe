




(function (root) {
  'use strict';
  root.UniverseEnv._registerObservation(function (core) {
  var num = core.num, clamp = core.clamp, vnorm = core.vnorm,
      vsub = core.vsub, SUN_RADIUS_KM = core.SUN_RADIUS_KM,
      shadowCanReach = core.shadowCanReach;
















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
  if (!(dOcc > 0)) return Infinity;
  var aOcc = Math.asin(clamp(occluder.radiusKm / dOcc, 0, 1));
  var aSun = Math.asin(clamp(SUN_RADIUS_KM / dSun, 0, 1));
  var ratio = aOcc / aSun;
  return ratio * ratio;
}

  return { shadowOccludersFor: shadowOccludersFor };
  });
})(typeof window !== 'undefined' ? window : globalThis);
