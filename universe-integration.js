/* Universe integration glue (Dec 6 upgrade): mounts the cockpit panel
   and wires its controls to the app's real simulation clock. Time
   acceleration and velocity scale are separate controls: time scale
   drives the app's `speed` global (sim seconds per real second);
   velocity scale is stored for flight modes and does not touch time.
   Telemetry fed to the panel comes from live app state only. */
(function () {
  'use strict';
  var velocityScale = 1;
  function mount() {
    var host = document.getElementById('cockpitMount');
    if (!host || !window.UniverseCockpit) return;
    /* Only wired controls get hooks: time scale drives the real bottom
       speed control (the app's speed lives in a closure, not on window).
       Abort/autopilot/sound/velocity have no app API yet, so their
       buttons render disabled instead of pretending to work. */
    var cockpit = window.UniverseCockpit.mount(host, {
      onTimeScale: function (scale) {
        var sel = document.getElementById('speedSel');
        var custom = document.getElementById('speedCustom');
        if (!sel || !(scale > 0)) return false;
        var match = Array.prototype.some.call(sel.options, function (o) {
          return parseFloat(o.value) === scale;
        });
        if (match) {
          sel.value = String(scale);
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (custom) {
          custom.value = String(scale);
          custom.dispatchEvent(new Event('change', { bubbles: true }));
        } else { return false; }
        return true;
      }
    }, { title: 'Cockpit', collapsed: true });
    window.UniverseCockpitInstance = cockpit;
    window.UniverseVelocityScale = function () { return velocityScale; };
    function tick() {
      var state = { velocityScale: velocityScale };
      var clockEl = document.getElementById('simClock');
      if (clockEl && clockEl.textContent && clockEl.textContent !== '—') {
        state.clock = clockEl.textContent.split('·')[0].trim();
      }
      var sel = document.getElementById('speedSel');
      if (sel) state.timeScale = parseFloat(sel.value);
      var badge = document.getElementById('modeBadge');
      if (badge) state.phase = badge.childNodes[0] ? badge.childNodes[0].textContent.trim() : '';
      cockpit.update(state);
    }
    tick();
    setInterval(tick, 1000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else { mount(); }
})();

/* Phase 2 glue: adaptive quality auto-select, context-loss recovery,
   live launch-site weather (Open-Meteo, no key; null on failure —
   never fabricated), floating-origin + altitude-band state exposed
   for the renderer. Scientific accuracy is independent of quality. */
(function () {
  'use strict';
  function boot() {
    var state = { quality: null, weather: null, band: null };
    if (window.UniverseGfx) {
      var signals = {
        webgpu: !!navigator.gpu,
        mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
        deviceMemory: navigator.deviceMemory || null,
        hardwareConcurrency: navigator.hardwareConcurrency || null,
        screenPixels: (window.screen.width || 0) * (window.screen.height || 0)
      };
      try { state.quality = UniverseGfx.autoSelectQuality(signals); } catch (e) { state.quality = null; }
      var canvas = document.querySelector('canvas');
      if (canvas && UniverseGfx.attachContextLossRecovery) {
        try {
          UniverseGfx.attachContextLossRecovery(canvas, function () {
            state.contextRestored = true;
          });
        } catch (e) { /* recovery is best-effort */ }
      }
    }
    if (window.UniverseCore && UniverseCore.createAltitudeBandMachine) {
      state.bandMachine = UniverseCore.createAltitudeBandMachine(0);
      state.origin = UniverseCore.createFloatingOrigin
        ? UniverseCore.createFloatingOrigin() : null;
    }
    /* Kennedy Space Center LC-39A coordinates (published pad location). */
    if (window.UniverseHuman && UniverseHuman.fetchOpenMeteo) {
      UniverseHuman.fetchOpenMeteo(28.6084, -80.6043)
        .then(function (w) { state.weather = w; })
        .catch(function () { state.weather = null; });
    }
    window.UniversePhase2 = state;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();

/* Phase 3 integration: single-scene registry, tile streamer, fluid
   backend selection, 3D cockpit description, mission consequence
   engine. All guarded — a missing module never breaks boot. */
(function () {
  'use strict';
  function boot3() {
    var p3 = { scene: null, stream: null, fluidBackend: null,
               cockpit3d: null, missions: null };
    try {
      if (window.UniverseScene && UniverseScene.createScene) {
        p3.scene = UniverseScene.createScene();
      }
    } catch (e) { p3.scene = null; }
    try {
      if (window.UniverseStream && UniverseStream.createTileStreamer) {
        p3.stream = UniverseStream.createTileStreamer({
          load: UniverseStream.createFetchLoader({})
        });
      }
    } catch (e) { p3.stream = null; }
    try {
      if (window.UniverseFluid && UniverseFluid.selectFluidBackend) {
        p3.fluidBackend = UniverseFluid.selectFluidBackend({
          webgpu: !!navigator.gpu,
          webgl2: !!window.WebGL2RenderingContext
        });
      }
    } catch (e) { p3.fluidBackend = null; }
    try {
      if (window.UniverseCockpit3D && UniverseCockpit3D.createCockpitScene) {
        p3.cockpit3d = UniverseCockpit3D.createCockpitScene();
      }
    } catch (e) { p3.cockpit3d = null; }
    try {
      if (window.UniverseMissions && UniverseMissions.createConsequenceEngine) {
        p3.missions = UniverseMissions.createConsequenceEngine();
      }
    } catch (e) { p3.missions = null; }
    window.UniversePhase3 = p3;
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot3);
  } else { boot3(); }
})();
