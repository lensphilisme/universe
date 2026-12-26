






































































(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseLOD = api;

  if (typeof require === 'function' && typeof module !== 'undefined' && module.exports !== undefined) {
    try { require('./universe-lod-observation.js'); }
    catch (e) { if (!e || e.code !== 'MODULE_NOT_FOUND') throw e; }
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';



  var BAND_0_MAX_R = 50;
  var BAND_1_MAX_R = 10;
  var BAND_2_MAX_R = 2;






  function bandFor(distance, radius, opts) {
    if (opts === true || (opts && opts.hero)) return 3;
    if (!(radius > 0) || !(distance >= 0) ||
        !Number.isFinite(radius) || !Number.isFinite(distance)) return 0;
    var r = distance / radius;
    if (!Number.isFinite(r)) return 0;
    if (r > BAND_0_MAX_R) return 0;
    if (r > BAND_1_MAX_R) return 1;
    if (r > BAND_2_MAX_R) return 2;
    return 3;
  }





  var api = {
    BAND_0_MAX_R: BAND_0_MAX_R, BAND_1_MAX_R: BAND_1_MAX_R,
    BAND_2_MAX_R: BAND_2_MAX_R, bandFor: bandFor,
    _registerObservation: function (factory) {
      Object.assign(api, factory({ bandFor: bandFor }));
      return api;
    }
  };
  return api;
});
