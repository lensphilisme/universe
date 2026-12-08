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
      if (document.body.classList.contains('search-open') ||
          document.body.classList.contains('dist-open') ||
          document.body.classList.contains('cockpit-open')) {
        document.body.classList.remove('search-open', 'dist-open', 'cockpit-open');
        if (window.UniverseUIUX && window.UniverseUIUX.syncBubbles) {
          window.UniverseUIUX.syncBubbles();
        }
        e.preventDefault();
        e.stopPropagation();
        return;
      }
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
        if (active.scrollIntoView) {
          active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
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

    /* Round 3: Distance / Cockpit / Search live as right-side bubbles.
       Click a bubble -> its panel takes its position back; click again
       (or open another panel / pick a search result) -> back to bubble.
       One panel at a time, so nothing hides behind anything else. */
    var rail = document.createElement('div');
    rail.id = 'bubbleRail';
    rail.setAttribute('aria-label', 'Panel shortcuts');
    var bubbles = [
      { cls: 'search-open', icon: '🔍', label: 'Search' },
      { cls: 'dist-open', icon: '↔', label: 'Distances' },
      { cls: 'cockpit-open', icon: '🎛', label: 'Cockpit' }
    ];
    function closeBubbles(except) {
      bubbles.forEach(function (b) {
        /* Guard the remove with contains(): in this Chromium build
           classList.remove() of an ABSENT class still queues a class
           mutation record, so an unconditional remove re-fires the
           body-class MutationObserver below, which calls closeBubbles
           again — an infinite microtask loop that starves rAF, fetch
           resolution and CDP from the moment 'surfacing'/'launching'
           is added (the dive/launch stall). Skipping absent classes
           makes closeBubbles mutation-free when nothing is open. */
        if (b.cls !== except && document.body.classList.contains(b.cls)) document.body.classList.remove(b.cls);
      });
      syncBubbles();
    }
    function syncBubbles() {
      Array.prototype.forEach.call(rail.children, function (btn, i) {
        btn.setAttribute('aria-expanded',
          document.body.classList.contains(bubbles[i].cls) ? 'true' : 'false');
      });
    }
    bubbles.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = b.icon;
      btn.title = b.label;
      btn.setAttribute('aria-label', b.label);
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function () {
        var opening = !document.body.classList.contains(b.cls);
        closeBubbles(b.cls);
        if (opening) {
          ['infoPanel', 'sidePanel'].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.classList.remove('show');
          });
        }
        document.body.classList.toggle(b.cls, opening);
        if (opening && b.cls === 'search-open' && searchInput) {
          searchInput.focus();
        }
        if (opening && b.cls === 'cockpit-open') {
          var mount = document.getElementById('cockpitMount');
          var exp = mount && mount.querySelector('.ucp-collapse[aria-expanded="false"]');
          if (exp) exp.click();
        }
        syncBubbles();
      });
      rail.appendChild(btn);
    });
    document.body.appendChild(rail);
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (document.body.classList.contains('surfacing') ||
            document.body.classList.contains('launching')) {
          closeBubbles(null);
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    /* Info/side panels opening sends bubbles back to the rail — the
       search-Earth case: cockpit must not hide behind the info panel. */
    ['infoPanel', 'sidePanel'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && window.MutationObserver) {
        new MutationObserver(function () {
          if (el.classList.contains('show')) closeBubbles(null);
        }).observe(el, { attributes: true, attributeFilter: ['class'] });
      }
    });
    if (searchRes) {
      searchRes.addEventListener('click', function () { closeBubbles(null); });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(
          (e.target && e.target.tagName) || '')) {
        closeBubbles('search-open');
        document.body.classList.add('search-open');
        syncBubbles();
        if (searchInput) setTimeout(function () { searchInput.focus(); }, 0);
      }
    });

    window.UniverseUIUX = { version: 3, legendCollapsible: !!legend,
      bubbles: true, closeBubbles: closeBubbles, syncBubbles: syncBubbles };
  });
})();
