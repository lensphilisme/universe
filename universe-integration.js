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
    var cockpit = window.UniverseCockpit.mount(host, {
      onTimeScale: function (scale) {
        if (typeof window.speed === 'number') window.speed = scale;
        return true;
      },
      onVelocityScale: function (scale) { velocityScale = scale; return true; },
      onAbort: function () {
        cockpit.appendEvent({ label: 'Abort requested by pilot', level: 'alert' });
        return true;
      },
      onAutopilot: function (on) {
        cockpit.appendEvent({ label: 'Autopilot ' + (on ? 'engaged' : 'disengaged'), level: 'info' });
        return true;
      },
      onSound: function () { return true; }
    }, { title: 'Cockpit', collapsed: window.innerWidth <= 700 });
    window.UniverseCockpitInstance = cockpit;
    window.UniverseVelocityScale = function () { return velocityScale; };
    function tick() {
      var state = { velocityScale: velocityScale };
      if (typeof window.simMs === 'number') {
        state.clock = new Date(window.simMs).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
      }
      if (typeof window.speed === 'number') state.timeScale = window.speed;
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
