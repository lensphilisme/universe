/* universe-trajectory-map.js — live 2D trajectory map, Simulation only.
 *
 * Owner design (2026-12-18, concept images abde8425 / 806bbf92):
 * top-down view from above Earth's north pole, Moon moving
 * COUNTERCLOCKWISE (Moon now on the right, moving up; Moon at
 * arrival ahead counterclockwise), spacecraft round trip drawn as
 * outbound + return arcs with direction arrows, MISS / INTERCEPT,
 * and a SIDE VIEW inset whose wedge is drawn at the actual live
 * plane angle (51.9 deg is a wide wedge, 1.0 deg nearly overlaps).
 *
 * Honesty rules: every number comes from the caller (ephemeris
 * Moon vectors, computed plane angle, parking-orbit speed). The
 * drawing is a labelled schematic — distances are compressed to
 * fit a phone panel; the angles, directions and costs are real.
 * Arrival epoch uses the guidance estimate already proven in
 * app.js (46 sim-days departure); it is labelled as an estimate.
 * This file is loaded only by simulation.html (excluded from
 * observation.html via its manifest) — no Observation leak.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.UniverseTrajectoryMap = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  var D2R = Math.PI / 180;
  var GUIDANCE_ESTIMATE_DAYS = 46; /* proven departure, app.js comment */

  /* Screen projection, north-pole top view. Inertial frame: Y is
   * Earth's north pole, equatorial plane is XZ. Viewed from +Y
   * with screen x = +X and screen y(down) = +Z, a body with
   * positive angular momentum about +Y (the Moon) moves
   * counterclockwise on screen: at the right side it moves up. */
  function projectNorthPole(rel) {
    return { x: rel[0], y: rel[2] };
  }
  /* Angle of a projected point, degrees CCW from screen-right. */
  function screenAngleDeg(p) {
    return Math.atan2(-p.y, p.x) / D2R;
  }
  function norm360(deg) { return ((deg % 360) + 360) % 360; }

  /* Plane-change cost at parking-orbit speed v (m/s):
   * dv = 2 v sin(angle/2). Real formula, live inputs. */
  function planeChangeDvMps(planeDeg, orbitSpeedMps) {
    return 2 * orbitSpeedMps * Math.sin(Math.abs(planeDeg) * D2R / 2);
  }
  /* Circular orbit speed at altitude altKm above Earth. */
  function parkingSpeedMps(altKm) {
    var mu = 3.986004418e14, R = 6371000;
    return Math.sqrt(mu / (R + Math.max(0, altKm) * 1000));
  }

  /* Geometry for one mode ('now' | 'hold'). Inputs are live:
   * planeDeg for that launch epoch, Moon relative vectors (m,
   * inertial, Earth-centred) at launch and at estimated arrival.
   * The map is rotated so Moon-now sits on the right; arrival is
   * then ahead counterclockwise by the real ephemeris delta. */
  function geometry(input) {
    var nowP = projectNorthPole(input.moonNowRel);
    var arrP = projectNorthPole(input.moonArrivalRel);
    var rot = screenAngleDeg(nowP);
    var arrivalDeg = norm360(screenAngleDeg(arrP) - rot);
    var planeDeg = Math.abs(input.planeDeg);
    /* Top-down projection of a ship at Moon distance in a plane
     * tilted by planeDeg: projected radius shrinks by cos(angle)
     * at maximum out-of-plane excursion — the visible miss. */
    var missFrac = Math.cos(Math.min(planeDeg, 89) * D2R);
    var intercept = planeDeg <= 5;
    return {
      mode: input.mode,
      planeDeg: planeDeg,
      arrivalDeg: arrivalDeg,
      moonNowDeg: 0,
      missFrac: missFrac,
      intercept: intercept,
      verdict: intercept ? 'INTERCEPT' : 'MISS',
      dvMps: planeChangeDvMps(planeDeg, input.orbitSpeedMps),
      moonDistKm: Math.hypot(input.moonNowRel[0], input.moonNowRel[1], input.moonNowRel[2]) / 1000
    };
  }

  function pt(cx, cy, r, degCCW) {
    var a = degCCW * D2R;
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  }
  function arrow(ctx, x, y, dirDegCCW, size, color) {
    var a = dirDegCCW * D2R;
    var dx = Math.cos(a), dy = -Math.sin(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + dx * size, y + dy * size);
    ctx.lineTo(x - dy * size * 0.55 - dx * size * 0.4, y + dx * size * 0.55 - dy * size * 0.4);
    ctx.lineTo(x + dy * size * 0.55 - dx * size * 0.4, y - dx * size * 0.55 - dy * size * 0.4);
    ctx.closePath(); ctx.fill();
  }
  function label(ctx, text, x, y, color, align) {
    ctx.fillStyle = color; ctx.textAlign = align || 'center';
    ctx.fillText(text, x, y);
  }

  /* Draw into a canvas sized w x h CSS pixels (caller scales DPR). */
  function draw(ctx, w, h, g, opts) {
    opts = opts || {};
    var accent = g.intercept ? '#34d399' : '#fb923c';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#060b18'; ctx.fillRect(0, 0, w, h);
    ctx.font = '11px system-ui,sans-serif';
    var cx = w * 0.52, cy = h * 0.42;
    var R = Math.min(w * 0.30, h * 0.36);
    /* Moon orbit ring */
    ctx.strokeStyle = 'rgba(59,130,246,.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    label(ctx, 'Moon orbit · counterclockwise', cx, cy - R - 6, '#93c5fd');

    var moonNow = pt(cx, cy, R, 0);
    var moonArr = pt(cx, cy, R, g.arrivalDeg);
    var endFrac = g.fuelShort ? g.apoFrac : g.missFrac;
    var shipEnd = pt(cx, cy, R * endFrac, g.arrivalDeg);

    /* Return arc first (under outbound): from arrival point,
     * continuing counterclockwise while falling back to Earth. */
    ctx.strokeStyle = g.intercept ? 'rgba(52,211,153,.55)' : 'rgba(251,146,60,.55)';
    ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath();
    var retSpan = 150;
    for (var i = 0; i <= 40; i++) {
      var f = i / 40;
      var p = pt(cx, cy, (R * g.missFrac) * (1 - f) + 14 * f, g.arrivalDeg + retSpan * f);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.setLineDash([]);
    var retMid = pt(cx, cy, R * 0.55, g.arrivalDeg + retSpan * 0.55);
    arrow(ctx, retMid[0], retMid[1], g.arrivalDeg + retSpan * 0.55 + 90, 6, accent);
    label(ctx, 'Return', retMid[0], retMid[1] + 16, accent);

    /* Outbound phasing arc: radius grows Earth -> Moon distance
     * while sweeping counterclockwise to the arrival angle. */
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2;
    if (!g.intercept) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    var sweep = Math.max(g.arrivalDeg, 20);
    for (var j = 0; j <= 60; j++) {
      var fj = j / 60;
      var rj = 14 + (R * g.missFrac - 14) * Math.pow(fj, 0.8);
      var pj = pt(cx, cy, rj, sweep * fj);
      if (j === 0) ctx.moveTo(pj[0], pj[1]); else ctx.lineTo(pj[0], pj[1]);
    }
    ctx.stroke(); ctx.setLineDash([]);
    var outMidF = 0.55;
    var outMid = pt(cx, cy, 14 + (R * g.missFrac - 14) * Math.pow(outMidF, 0.8), sweep * outMidF);
    arrow(ctx, outMid[0], outMid[1], sweep * outMidF + 90, 7, accent);
    label(ctx, 'Outbound', outMid[0], outMid[1] - 10, accent);

    /* Earth */
    var eg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
    eg.addColorStop(0, '#7dd3fc'); eg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'Earth', cx, cy + 28, '#e5e7eb');

    /* Moon now (ghost) + CCW arrow pointing up at right side */
    ctx.strokeStyle = '#d1d5db'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(moonNow[0], moonNow[1], 8, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    arrow(ctx, moonNow[0], moonNow[1] - 16, 90, 7, '#e5e7eb');
    label(ctx, 'Moon now', moonNow[0], moonNow[1] + 24, '#e5e7eb');

    /* Moon at arrival (solid) */
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(moonArr[0], moonArr[1], 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath(); ctx.arc(moonArr[0] - 3, moonArr[1] - 2, 2, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'Moon at arrival', moonArr[0], moonArr[1] - 14, '#e5e7eb');
    label(ctx, '(~' + GUIDANCE_ESTIMATE_DAYS + 'd estimate)', moonArr[0], moonArr[1] + 24, '#9ca3af');

    /* Verdict at ship end point */
    if (g.intercept) {
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(moonArr[0], moonArr[1], 13, 0, Math.PI * 2); ctx.stroke();
      label(ctx, '✓ INTERCEPT', shipEnd[0], shipEnd[1] + 38, '#34d399');
    } else {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(shipEnd[0] - 7, shipEnd[1] - 7); ctx.lineTo(shipEnd[0] + 7, shipEnd[1] + 7);
      ctx.moveTo(shipEnd[0] + 7, shipEnd[1] - 7); ctx.lineTo(shipEnd[0] - 7, shipEnd[1] + 7);
      ctx.stroke();
      label(ctx, '✕ MISS', shipEnd[0], shipEnd[1] + 24, '#ef4444');
    }

    /* SIDE VIEW inset: wedge drawn at the actual plane angle. */
    var bx = 8, by = h - 86, bw = Math.min(150, w * 0.42), bh = 78;
    ctx.fillStyle = 'rgba(10,16,32,.92)';
    ctx.strokeStyle = 'rgba(147,197,253,.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8); else ctx.rect(bx, by, bw, bh);
    ctx.fill(); ctx.stroke();
    label(ctx, 'SIDE VIEW — plane angle', bx + 8, by + 14, '#93c5fd', 'left');
    var vx = bx + 18, vy = by + bh - 16;
    var L = bw - 34;
    var ang = Math.min(g.planeDeg, 89) * D2R;
    if (Math.sin(ang) * L > bh - 34) L = (bh - 34) / Math.sin(ang);
    var moonEnd = [vx + (bw - 34), vy];
    var shipLineEnd = [vx + L * Math.cos(ang), vy - L * Math.sin(ang)];
    /* wedge fill between Moon plane and spacecraft plane */
    ctx.fillStyle = g.intercept ? 'rgba(52,211,153,.28)' : 'rgba(251,146,60,.32)';
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.arc(vx, vy, Math.min(L, bw - 34), 0, -ang, true);
    ctx.closePath(); ctx.fill();
    /* Moon plane line */
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(moonEnd[0], moonEnd[1]); ctx.stroke();
    /* Spacecraft plane line */
    ctx.strokeStyle = accent;
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(shipLineEnd[0], shipLineEnd[1]); ctx.stroke();
    /* Earth vertex + ship dot */
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath(); ctx.arc(vx, vy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(shipLineEnd[0], shipLineEnd[1], 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 13px system-ui,sans-serif';
    label(ctx, g.planeDeg.toFixed(1) + '°', vx + 30, vy - 8, accent, 'left');
    ctx.font = '10px system-ui,sans-serif';
    label(ctx, 'Moon plane', moonEnd[0], moonEnd[1] + 12, '#93c5fd', 'right');
    label(ctx, 'spacecraft plane', shipLineEnd[0], shipLineEnd[1] - 6, accent,
      shipLineEnd[0] > bx + bw - 70 ? 'right' : 'left');
    return g;
  }

  /* ---- deep-local-17 LIVE map (owner 2026-12-18) ----
   * Fixed inertial north-pole frame: NOT re-rotated each frame, so
   * the Moon dot visibly travels counterclockwise and the ship dot
   * moves along its path as sim time advances / warp runs. Plane
   * angle is recomputed by caller every tick from pad rotation
   * (pre-launch) or ship state vectors (in flight), so waiting or
   * advancing time visibly shrinks the wedge toward the window
   * and grows it again after passing. Projection verdict comes
   * from that live angle + guidance phase: no fake success — a
   * misaligned plane draws a dotted MISS that never joins the
   * target lunar orbit and falls back on the return arc. */
  function schematicFrac(distM, moonDistM) {
    var R = 6371000;
    var f = Math.log(1 + Math.max(0, distM) / R) / Math.log(1 + Math.max(1, moonDistM) / R);
    return Math.min(1.18, Math.max(0, f));
  }
  /* Max apoapsis reachable with dvAvailableMps burned prograde at
   * parking perigee (vis-viva). Real physics, live inputs: a fuel-
   * short ship climbs to this apoapsis, turns around, falls back. */
  function reachableApoKm(dvAvailableMps, parkingAltKm) {
    var mu = 3.986004418e14, rp = 6371000 + Math.max(0, parkingAltKm || 200) * 1000;
    var v = Math.sqrt(mu / rp) + Math.max(0, dvAvailableMps || 0);
    var denom = 2 / rp - v * v / mu;
    if (denom <= 0) return Infinity; /* escape energy */
    var a = 1 / denom;
    return (2 * a - rp) / 1000; /* apoapsis radius km from Earth centre */
  }
  function liveGeometry(input) {
    var moonP = projectNorthPole(input.moonNowRel);
    var arrP = projectNorthPole(input.moonArrivalRel);
    var moonDistM = Math.hypot(input.moonNowRel[0], input.moonNowRel[1], input.moonNowRel[2]);
    var planeDeg = Math.abs(input.planeDeg);
    var phase = input.phase || 'pad';
    var captured = ['lunar-orbit','arrival','lunar-circularise','return-wait'].includes(phase);
    var apoKm = reachableApoKm(input.dvAvailableMps, input.parkingAltKm);
    var moonDistKm0 = moonDistM / 1000;
    var fuelShort = !captured && input.dvAvailableMps != null && apoKm < moonDistKm0;
    var intercept = !fuelShort && (captured || planeDeg <= 5);
    var ship = null;
    if (input.shipRel) {
      var sp = projectNorthPole(input.shipRel);
      var sd = Math.hypot(input.shipRel[0], input.shipRel[1], input.shipRel[2]);
      ship = { deg: screenAngleDeg(sp), frac: schematicFrac(sd, moonDistM), distKm: sd / 1000 };
    }
    return {
      live: true, phase: phase, planeDeg: planeDeg, intercept: intercept,
      verdict: captured ? 'IN LUNAR ORBIT' : fuelShort ? 'FUEL SHORT — falls back' : intercept ? 'INTERCEPT' : 'MISS — no lunar orbit',
      fuelShort: fuelShort,
      dvAvailableMps: input.dvAvailableMps != null ? input.dvAvailableMps : null,
      reachableApoKm: apoKm === Infinity ? null : apoKm,
      apoFrac: fuelShort ? schematicFrac(apoKm * 1000, moonDistM) : null,
      moonDeg: screenAngleDeg(moonP),
      arrivalDeg: screenAngleDeg(arrP),
      arrivalAheadDeg: norm360(screenAngleDeg(arrP) - screenAngleDeg(moonP)),
      missFrac: Math.cos(Math.min(planeDeg, 89) * D2R),
      ship: ship,
      parkingAltKm: input.parkingAltKm || 200,
      targetLunarOrbitKm: input.targetLunarOrbitKm || 0,
      dvMps: planeChangeDvMps(planeDeg, input.orbitSpeedMps || parkingSpeedMps(input.parkingAltKm || 200)),
      moonDistKm: moonDistM / 1000,
      shipMoonKm: input.shipRel ? Math.hypot(
        input.shipRel[0]-input.moonNowRel[0], input.shipRel[1]-input.moonNowRel[1],
        input.shipRel[2]-input.moonNowRel[2]) / 1000 : null
    };
  }
  function drawLive(ctx, w, h, g) {
    var accent = g.intercept ? '#34d399' : '#fb923c';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#060b18'; ctx.fillRect(0, 0, w, h);
    ctx.font = '11px system-ui,sans-serif';
    var cx = w * 0.50, cy = h * 0.40;
    var R = Math.min(w * 0.34, h * 0.34);
    var moonNow = pt(cx, cy, R, g.moonDeg);
    var moonArr = pt(cx, cy, R, g.arrivalDeg);
    var endFrac = g.fuelShort ? g.apoFrac : g.missFrac;
    var shipEnd = pt(cx, cy, R * endFrac, g.arrivalDeg);
    var startDeg = g.ship ? g.ship.deg : g.moonDeg - 40;
    var startFrac = g.ship ? Math.max(g.ship.frac, 0.10) : 0.10;
    /* Moon orbit ring + CCW direction */
    ctx.strokeStyle = 'rgba(59,130,246,.75)'; ctx.lineWidth = 1.5; ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    label(ctx, 'Moon orbit · counterclockwise · LIVE', cx, cy - R - 6, '#93c5fd');
    /* Earth parking orbit dotted */
    ctx.strokeStyle = 'rgba(125,211,252,.8)'; ctx.setLineDash([2, 3]); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(20, R * 0.16), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'parking ' + Math.round(g.parkingAltKm) + ' km', cx + R * 0.16 + 34, cy + 4, '#7dd3fc', 'left');
    /* Return / fallback arc (dotted): intercept returns after lunar
     * orbit; miss falls back without ever joining it. */
    ctx.strokeStyle = g.intercept ? 'rgba(52,211,153,.55)' : 'rgba(239,68,68,.65)';
    ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var i = 0; i <= 40; i++) {
      var f = i / 40;
      var p = pt(cx, cy, (R * endFrac) * (1 - f) + 14 * f, g.arrivalDeg + 150 * f);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.setLineDash([]);
    var retMid = pt(cx, cy, R * 0.55, g.arrivalDeg + 82);
    arrow(ctx, retMid[0], retMid[1], g.arrivalDeg + 172, 6, accent);
    label(ctx, g.fuelShort ? 'falls back to Earth' : g.intercept ? 'Return' : 'fallback return', retMid[0], retMid[1] + 16, accent);
    /* Outbound projected path dotted from ship dot / pad */
    var sweep = norm360(g.arrivalDeg - startDeg); if (sweep < 20) sweep += 360;
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (var j = 0; j <= 60; j++) {
      var fj = j / 60;
      var rj = R * (startFrac + (endFrac - startFrac) * Math.pow(fj, 0.8));
      var pj = pt(cx, cy, rj, startDeg + sweep * fj);
      if (j === 0) ctx.moveTo(pj[0], pj[1]); else ctx.lineTo(pj[0], pj[1]);
    }
    ctx.stroke(); ctx.setLineDash([]);
    var outMid = pt(cx, cy, R * (startFrac + (endFrac - startFrac) * 0.62), startDeg + sweep * 0.55);
    arrow(ctx, outMid[0], outMid[1], startDeg + sweep * 0.55 + 90, 7, accent);
    label(ctx, 'projected path', outMid[0], outMid[1] - 10, accent);
    /* Target lunar orbit dotted circle at chosen x km (schematic
     * radius, real label; 0 = elliptical capture). */
    var tKm = g.targetLunarOrbitKm;
    var tR = tKm > 0 ? Math.max(11, Math.min(26, 9 + Math.log10(tKm) * 5)) : 18;
    ctx.strokeStyle = '#e5e7eb'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (tKm > 0) ctx.arc(moonArr[0], moonArr[1], tR, 0, Math.PI * 2);
    else ctx.ellipse(moonArr[0], moonArr[1], tR * 1.5, tR * 0.7, -0.5, 0, Math.PI * 2);
    ctx.stroke(); ctx.setLineDash([]);
    label(ctx, tKm > 0 ? 'target orbit ' + tKm + ' km' : 'elliptical capture orbit',
      moonArr[0], moonArr[1] - tR - 16, '#e5e7eb');
    /* Earth */
    var eg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
    eg.addColorStop(0, '#7dd3fc'); eg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'Earth', cx, cy + 28, '#e5e7eb');
    /* Moon live dot + CCW arrow tangent */
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(moonNow[0], moonNow[1], 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath(); ctx.arc(moonNow[0] - 3, moonNow[1] - 2, 2, 0, Math.PI * 2); ctx.fill();
    arrow(ctx, moonNow[0] + Math.cos((g.moonDeg + 90) * D2R) * 16,
      moonNow[1] - Math.sin((g.moonDeg + 90) * D2R) * 16, g.moonDeg + 90, 7, '#e5e7eb');
    label(ctx, 'Moon (live)', moonNow[0], moonNow[1] + 24, '#e5e7eb');
    /* Projected intercept point */
    ctx.strokeStyle = '#d1d5db'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(moonArr[0], moonArr[1], 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, 'Moon at arrival (~' + GUIDANCE_ESTIMATE_DAYS + 'd est.)', moonArr[0], moonArr[1] + tR + 14, '#9ca3af');
    if (g.fuelShort) {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(shipEnd[0], shipEnd[1], 7, 0, Math.PI * 2); ctx.stroke();
      label(ctx, 'turnaround ' + Math.round(g.reachableApoKm).toLocaleString() + ' km', shipEnd[0], shipEnd[1] - 14, '#ef4444');
      label(ctx, '✕ ' + g.verdict, shipEnd[0], shipEnd[1] + 24, '#ef4444');
    } else if (g.intercept) label(ctx, '✓ ' + g.verdict, shipEnd[0], shipEnd[1] + tR + 30, '#34d399');
    else {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(shipEnd[0] - 7, shipEnd[1] - 7); ctx.lineTo(shipEnd[0] + 7, shipEnd[1] + 7);
      ctx.moveTo(shipEnd[0] + 7, shipEnd[1] - 7); ctx.lineTo(shipEnd[0] - 7, shipEnd[1] + 7);
      ctx.stroke();
      label(ctx, '✕ ' + g.verdict, shipEnd[0], shipEnd[1] + 24, '#ef4444');
    }
    /* Spacecraft live dot */
    if (g.ship) {
      var sd = pt(cx, cy, R * g.ship.frac, g.ship.deg);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(sd[0], sd[1], 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sd[0], sd[1], 8, 0, Math.PI * 2); ctx.stroke();
      label(ctx, 'spacecraft', sd[0], sd[1] - 14, '#facc15');
    } else label(ctx, 'spacecraft on pad', cx, cy + 42, '#facc15');
    /* Side-view wedge at live angle (reuse draw() inset geometry) */
    var bx = 8, by = h - 86, bw = Math.min(150, w * 0.42), bh = 78;
    ctx.fillStyle = 'rgba(10,16,32,.92)'; ctx.strokeStyle = 'rgba(147,197,253,.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8); else ctx.rect(bx, by, bw, bh);
    ctx.fill(); ctx.stroke();
    label(ctx, 'SIDE VIEW — plane angle LIVE', bx + 8, by + 14, '#93c5fd', 'left');
    var vx = bx + 18, vy = by + bh - 16, L = bw - 34;
    var ang = Math.min(g.planeDeg, 89) * D2R;
    if (Math.sin(ang) * L > bh - 34) L = (bh - 34) / Math.sin(ang);
    var moonEnd = [vx + (bw - 34), vy];
    var shipLineEnd = [vx + L * Math.cos(ang), vy - L * Math.sin(ang)];
    ctx.fillStyle = g.intercept ? 'rgba(52,211,153,.28)' : 'rgba(251,146,60,.32)';
    ctx.beginPath(); ctx.moveTo(vx, vy);
    ctx.arc(vx, vy, Math.min(L, bw - 34), 0, -ang, true);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(moonEnd[0], moonEnd[1]); ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(shipLineEnd[0], shipLineEnd[1]); ctx.stroke();
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath(); ctx.arc(vx, vy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(shipLineEnd[0], shipLineEnd[1], 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 13px system-ui,sans-serif';
    label(ctx, g.planeDeg.toFixed(1) + '°', vx + 30, vy - 8, accent, 'left');
    ctx.font = '10px system-ui,sans-serif';
    label(ctx, 'Moon plane', moonEnd[0], moonEnd[1] + 12, '#93c5fd', 'right');
    label(ctx, 'spacecraft plane', shipLineEnd[0], shipLineEnd[1] - 6, accent,
      shipLineEnd[0] > bx + bw - 70 ? 'right' : 'left');
    return g;
  }


  return {
    GUIDANCE_ESTIMATE_DAYS: GUIDANCE_ESTIMATE_DAYS,
    projectNorthPole: projectNorthPole,
    screenAngleDeg: screenAngleDeg,
    norm360: norm360,
    planeChangeDvMps: planeChangeDvMps,
    parkingSpeedMps: parkingSpeedMps,
    geometry: geometry,
    draw: draw,
    schematicFrac: schematicFrac,
    reachableApoKm: reachableApoKm,
    liveGeometry: liveGeometry,
    drawLive: drawLive
  };
});
