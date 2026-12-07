/* Universe UI/UX pass: panel behaviour so nothing hides the view.
   - Legend collapses to a strip with a real toggle button.
   - Telemetry header is keyboard-operable with aria-expanded.
   - Escape closes the topmost chrome layer only (modes menu, telemetry,
     legend, time jumps) before the app's own Escape handling.
   - Space on a focused button/link activates it instead of pausing.
   - Mobile section label stays in sync with programmatic mode changes.
   - One-character search explains itself; error banner is dismissible. */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else { fn(); }
  }

  ready(function () {
    var legend = document.getElementById('legend');
    function armLegend() {
      if (!legend || legend.querySelector('.legendTgl')) return;
      var tgl = document.createElement('button');
      tgl.type = 'button';
      tgl.className = 'legendTgl';
      var open = legend.classList.contains('open');
      tgl.textContent = open ? 'ⓘ ▾' : 'ⓘ ▸';
      tgl.setAttribute('aria-expanded', open ? 'true' : 'false');
      tgl.setAttribute('aria-label', 'About this view');
      tgl.title = 'About this view';
      legend.insertBefore(tgl, legend.firstChild);
      tgl.addEventListener('click', function () {
        var nowOpen = legend.classList.toggle('open');
        tgl.textContent = nowOpen ? 'ⓘ ▾' : 'ⓘ ▸';
        tgl.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      });
    }
    if (legend) {
      armLegend();
      /* Mode changes rewrite the legend HTML; re-arm the toggle. */
      if (window.MutationObserver) {
        new MutationObserver(armLegend).observe(legend, { childList: true });
      }
    }

    var telemetry = document.getElementById('telemetry');
    if (telemetry) {
      var head = telemetry.querySelector('h4');
      if (head) {
        head.setAttribute('role', 'button');
        head.setAttribute('tabindex', '0');
        head.setAttribute('aria-expanded', 'false');
        var sync = function () {
          head.setAttribute('aria-expanded',
            telemetry.classList.contains('open') ? 'true' : 'false');
        };
        head.addEventListener('click', function () { setTimeout(sync, 0); });
        head.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            telemetry.classList.toggle('open');
            sync();
          }
        });
      }
    }

    document.addEventListener('keydown', function (e) {
      if (e.code === 'Space') {
        var t = e.target;
        var tag = (t && t.tagName) || '';
        if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(tag) ||
            (t && t.isContentEditable)) {
          /* Let the focused control handle Space; the app's global
             handler would otherwise pause the simulation instead. */
          e.stopPropagation();
        }
        return;
      }
      if (e.key !== 'Escape') return;
      var topstack = document.getElementById('topstack');
      var controls = document.querySelector('.controls');
      var closed = false;
      if (topstack && topstack.classList.contains('open')) {
        topstack.classList.remove('open');
        var mt = document.getElementById('modesToggle');
        if (mt) mt.setAttribute('aria-expanded', 'false');
        closed = true;
      } else if (telemetry && telemetry.classList.contains('open')) {
        telemetry.classList.remove('open');
        closed = true;
      } else if (legend && legend.classList.contains('open')) {
        legend.classList.remove('open');
        var lt = legend.querySelector('.legendTgl');
        if (lt) {
          lt.textContent = 'ⓘ ▸';
          lt.setAttribute('aria-expanded', 'false');
        }
        closed = true;
      } else if (controls && controls.classList.contains('expanded')) {
        controls.classList.remove('expanded');
        var tt = document.getElementById('timeToggle');
        if (tt) {
          tt.setAttribute('aria-expanded', 'false');
          tt.textContent = '⏱ ▾';
        }
        closed = true;
      }
      if (closed) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    var modesNav = document.getElementById('modesNav');
    var modesTxt = document.getElementById('modesToggleTxt');
    function syncModeLabel() {
      if (!modesNav || !modesTxt) return;
      var active = modesNav.querySelector('.mode-btn.active');
      if (active && modesTxt.textContent !== active.textContent.trim()) {
        modesTxt.textContent = active.textContent.trim();
      }
    }
    if (modesNav && window.MutationObserver) {
      new MutationObserver(syncModeLabel).observe(modesNav, {
        attributes: true, attributeFilter: ['class'], subtree: true
      });
      syncModeLabel();
    }

    var searchInput = document.getElementById('searchInput');
    var searchRes = document.getElementById('searchRes');
    if (searchInput && searchRes) {
      searchInput.addEventListener('input', function () {
        if (searchInput.value.trim().length === 1) {
          searchRes.innerHTML =
            '<div class="grp-h">Type at least 2 characters to search</div>';
          searchRes.classList.add('show');
        }
      });
    }

    var err = document.getElementById('err');
    if (err) {
      err.setAttribute('title', 'Tap to dismiss');
      err.addEventListener('click', function () {
        err.style.display = 'none';
      });
    }

    window.UniverseUIUX = { version: 1, legendCollapsible: !!legend };
  });
})();
