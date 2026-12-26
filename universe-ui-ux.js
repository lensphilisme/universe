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
      if (window.__UNIVERSE_ENTRY_LOCK === 'simulation') return; /* deep-local-48 */
      if (document.body.classList.contains('search-open') ||
          document.body.classList.contains('dist-open')) { /* deep-local-78 dead cockpit retired */
        /* If focus is inside the panel being closed (search input is
           the common case), return it to that panel's rail bubble
           instead of dropping it to <body>. */
        var panelIds = ['searchInput', 'telemetry'];
        var openCls = ['search-open', 'dist-open'];
        var focusIdx = -1;
        for (var i = 0; i < openCls.length; i++) {
          var p = document.getElementById(panelIds[i]);
          if (document.body.classList.contains(openCls[i]) && p &&
              p.contains(document.activeElement)) focusIdx = i;
        }
        document.body.classList.remove('search-open', 'dist-open');
        if (window.UniverseUIUX && window.UniverseUIUX.syncBubbles) {
          window.UniverseUIUX.syncBubbles();
        }
        if (focusIdx >= 0) {
          var rb = document.querySelectorAll('#bubbleRail button')[focusIdx];
          if (rb) rb.focus();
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
        /* LaneD229: Escape closed telemetry but left its header
           aria-expanded=true (legend/modes/time all sync theirs). */
        var th = telemetry.querySelector('h4');
        if (th) th.setAttribute('aria-expanded', 'false');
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
        } else if (searchInput.value.trim().length === 0 &&
            searchRes.textContent.indexOf('Type at least 2') >= 0) {
          /* LaneD229: clearing the box left our 1-char hint on
             screen forever; only ever clear our own hint, never
             app-owned results. */
          searchRes.innerHTML = '';
          searchRes.classList.remove('show');
        }
      });
    }

    /* Dismissible banners are keyboard-operable too, and dismissing
       one never drops focus to <body> (which restarts tab order at
       the top of the page): focus lands on a stable chrome landmark. */
    function focusLandmark() {
      var t = document.getElementById('modesToggle');
      if (t && t.offsetParent !== null) { t.focus(); return; }
      var railBtn = document.querySelector('#bubbleRail button');
      if (railBtn) railBtn.focus();
    }
    ['err', 'loadIssue'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.setAttribute('title', 'Tap to dismiss');
      el.setAttribute('tabindex', '0');
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', 'Dismiss message');
      el.addEventListener('click', function () {
        el.style.display = 'none';
        if (document.activeElement === el) focusLandmark();
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          el.style.display = 'none';
          focusLandmark();
        }
      });
    });

    if (window.__UNIVERSE_ENTRY_LOCK === 'simulation') return; /* deep-local-48: Observation bubbles/panels never created in Simulation */
    /* Round 3: Distance / Cockpit / Search live as right-side bubbles.
       Click a bubble -> its panel takes its position back; click again
       (or open another panel / pick a search result) -> back to bubble.
       One panel at a time, so nothing hides behind anything else. */
    var rail = document.createElement('div');
    rail.id = 'bubbleRail';
    rail.setAttribute('aria-label', 'Panel shortcuts');
    var bubbles = [
      { cls: 'search-open', icon: '🔍', label: 'Search' },
      { cls: 'dist-open', icon: '↔', label: 'Distances' } /* deep-local-63 no cockpit bubble in Observation */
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


    /* Panel view fix (2026-12-12): every overlay panel can be hidden to
       a small tab/bubble; hiding removes it from layout entirely
       (display:none via body class) so no invisible click-blocker is
       left over the canvas. Tabs only show while their panel is both
       user-hidden and otherwise active. */
    function mkBtn(id, cls, text, label) {
      var b = document.createElement('button');
      b.type = 'button'; b.id = id; b.className = cls;
      b.textContent = text; b.title = label;
      b.setAttribute('aria-label', label);
      return b;
    }
    function hideable(panelId, hideId, showId, bodyCls, showIcon, noun) {
      var panel = document.getElementById(panelId);
      if (!panel) return;
      var hide = mkBtn(hideId, 'panel-hide-btn', '▾', 'Hide ' + noun);
      hide.setAttribute('aria-expanded', 'true');
      panel.appendChild(hide);
      var show = mkBtn(showId, 'panel-show-tab', showIcon, 'Show ' + noun);
      show.hidden = true;
      show.setAttribute('aria-expanded', 'false');
      document.body.appendChild(show);
      function sync() {
        var userHidden = document.body.classList.contains(bodyCls);
        show.hidden = !(userHidden && !panel.hidden);
        hide.setAttribute('aria-expanded', userHidden ? 'false' : 'true');
        show.setAttribute('aria-expanded', userHidden ? 'false' : 'true');
      }
      /* Focus follows the panel state: hiding moves focus to the tab
         that reopens it, showing returns it to the hide button —
         never dropped to <body> when the focused button unmounts. */
      hide.addEventListener('click', function () {
        document.body.classList.add(bodyCls); sync();
        if (!show.hidden) show.focus();
      });
      show.addEventListener('click', function () {
        document.body.classList.remove(bodyCls); sync();
        hide.focus();
      });
      if (window.MutationObserver) {
        new MutationObserver(sync).observe(panel,
          { attributes: true, attributeFilter: ['hidden'] });
        new MutationObserver(sync).observe(document.body,
          { attributes: true, attributeFilter: ['class'] });
      }
      sync();
    }
    hideable('orbitCtl', 'orbitHide', 'orbitShow', 'orbit-hidden', '🛰', 'orbit panel');
    hideable('physicalViewCtl', 'physicalHide', 'physicalShow', 'physical-hidden', '🛬', 'descent panel');

    /* Time controls: in sim contexts the bubble already reopens them,
       so the in-panel hide just closes via the bubble state; in the
       observatory the panel hides to a small bottom tab. */
    var controlsEl = document.querySelector('.controls');
    if (controlsEl) {
      var cHide = mkBtn('controlsHide', '', '▾', 'Hide time controls');
      var firstRow = controlsEl.querySelector('.row');
      if (firstRow) firstRow.appendChild(cHide);
      var cShow = mkBtn('controlsShow', 'panel-show-tab', '⏱', 'Show time controls');
      cShow.hidden = true;
      document.body.appendChild(cShow);
      cHide.addEventListener('click', function () {
        if (document.body.classList.contains('sim-clock-context') ||
            document.body.classList.contains('surfacing') ||
            document.body.classList.contains('launching')) {
          document.body.classList.remove('launch-hud-open');
          var bub = document.getElementById('launchHudBubble');
          /* deep-local-112: lcHudBubbleSync is the single owner of
             bubble icon/aria/title for the launch-hud-open state;
             delegate instead of duplicating its strings here. */
          if (typeof window.lcHudBubbleSync === 'function') window.lcHudBubbleSync();
          else if (bub) {
            bub.textContent = '🎛️';
            bub.setAttribute('aria-expanded', 'false');
            bub.setAttribute('aria-label', 'Flight data — show HUD');
            bub.title = 'Telemetry and time controls';
          }
          if (typeof window.measureLabelClear === 'function') {
            window.measureLabelClearKey = '';
            window.measureLabelClear();
          }
          if (bub) bub.focus();
        } else {
          document.body.classList.add('controls-hidden');
          cShow.hidden = false;
          cShow.focus();
        }
      });
      cShow.addEventListener('click', function () {
        document.body.classList.remove('controls-hidden');
        cShow.hidden = true;
        cHide.focus();
      });
    }

    /* Title + nav stack hide to a small top-left tab. */
    var topEl = document.querySelector('.top');
    if (topEl) {
      var chromeHide = mkBtn('chromeHide', '', '▴', 'Hide title and navigation');
      topEl.appendChild(chromeHide);
      var chromeShow = mkBtn('chromeShow', 'panel-show-tab', '☰', 'Show title and navigation');
      chromeShow.hidden = true;
      document.body.appendChild(chromeShow);
      chromeHide.addEventListener('click', function () {
        document.body.classList.add('chrome-hidden');
        chromeShow.hidden = false;
        chromeShow.focus();
      });
      chromeShow.addEventListener('click', function () {
        document.body.classList.remove('chrome-hidden');
        chromeShow.hidden = true;
        chromeHide.focus();
      });
    }

    /* Closing the info card unmounts the focused close button;
       land focus on the search bubble (same right-hand landmark
       cluster) instead of <body>. */
    var closeInfo = document.getElementById('closeInfo');
    if (closeInfo) {
      closeInfo.addEventListener('click', function () {
        var rb = document.querySelector('#bubbleRail button');
        if (rb) rb.focus();
      });
    }

    /* Polish40: the entry picker and launch gate are aria-modal, but
       every chrome control behind them stayed tabbable (tab walked the
       invisible observatory behind the ring). Inert the background
       while either modal is visible; the flight recorder stays live
       (its pill sits above both overlays by design, z 320). */
    function modalUp() {
      /* LaneD229: a [hidden] modal (picker.css #entryPicker[hidden]
         display:none) has style.display==='' so it read as "up"
         forever and inerted the whole background behind it. */
      var picker = document.getElementById('entryPicker');
      if (picker && !picker.hidden && picker.style.display !== 'none') return picker;
      var gate = document.getElementById('launchAssetGate');
      if (gate && !gate.hidden && gate.style.display !== 'none' && gate.style.display !== '') return gate;
      return null;
    }
    function syncModalInert() {
      var modal = modalUp();
      Array.prototype.forEach.call(document.body.children, function (el) {
        if (el === modal || el.id === 'flightRecorderUI' ||
            el.tagName === 'SCRIPT') {
          if (el.inert) el.inert = false;
          return;
        }
        var want = !!modal;
        if (!!el.inert !== want) el.inert = want;
      });
    }
    syncModalInert();
    if (window.MutationObserver) {
      var modalObs = new MutationObserver(syncModalInert);
      modalObs.observe(document.body, { childList: true });
      ['entryPicker', 'launchAssetGate'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) modalObs.observe(el, { attributes: true, attributeFilter: ['style', 'hidden'] });
      });
      /* The gate element is created by app.js after this module runs;
         watch for its arrival once, then observe its style. */
      var gateWatch = new MutationObserver(function () {
        var gate = document.getElementById('launchAssetGate');
        if (gate) {
          modalObs.observe(gate, { attributes: true, attributeFilter: ['style', 'hidden'] });
          gateWatch.disconnect();
          syncModalInert();
        }
      });
      gateWatch.observe(document.body, { childList: true });
    }

    window.UniverseUIUX = { version: 6, panelHide: true, legendCollapsible: !!legend,
      syncModalInert: syncModalInert,
      bubbles: true, closeBubbles: closeBubbles, syncBubbles: syncBubbles };
  });
})();
