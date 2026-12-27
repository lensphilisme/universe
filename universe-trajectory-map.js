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
 * Arrival epoch uses the guidance estimate (46 sim-days,
 * moon229: flown capture ranged ~18-67 d by epoch/phasing,
 * splash ~29-82 d — a range, not a promise; the solver's
 * ~12 d Hohmann missionDays in app.js is NOT the flown
 * phasing duration). Labelled as an estimate wherever drawn.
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
  /* deep-local-159 spine constants single-sourced. */
  var SPINE_C = (typeof globalThis !== 'undefined' && globalThis.UniverseSpine) ? globalThis.UniverseSpine.CONSTANTS : (typeof require === 'function' ? require('./universe-spine.js').CONSTANTS : null);
  var GUIDANCE_ESTIMATE_DAYS = 46; /* median-ish capture est; see range */
  var GUIDANCE_ESTIMATE_RANGE_DAYS = [18, 67]; /* moon229 flown capture range */
  var MISSION_ESTIMATE_RANGE_DAYS = [29, 82]; /* moon229 flown splash range */

  /* Screen projection, north-pole top view. Inertial frame: Y is
   * Earth's north pole, equatorial plane is XZ. Viewed from +Y
   * with screen x = +X and screen y(down) = +Z, a body with
   * positive angular momentum about +Y (the Moon) moves
   * counterclockwise on screen: at the right side it moves up. */
  /* deep-local-91: a NaN/missing state vector must degrade to a
   * labelled MISS at the origin, never throw (missing vector) or
   * paint NaN coordinates (blank map) or read as INTERCEPT. */
  function fin(v, d) { return (typeof v === 'number' && Number.isFinite(v)) ? v : (d || 0); } /* deep-local-101: true/'5'/[5] coerced into plane/dv readings */
  /* deep-local-93: optional pooled `out`; default fresh. The 250 ms
   * live path no longer projects through objects at all (angles
   * computed from scalars in geometry/liveGeometry). */
  function projectNorthPole(rel, out) {
    var r = (out && typeof out === 'object') ? out : {};
    r.x = fin(rel && rel[0]); r.y = fin(rel && rel[2]);
    return r;
  }
  function angleOfRel(rel) {
    return Math.atan2(-fin(rel && rel[2]), fin(rel && rel[0])) / D2R;
  }
  /* Angle of a projected point, degrees CCW from screen-right. */
  function screenAngleDeg(p) {
    /* deep-local-98: null point threw; non-finite coords read 0. */
    return Math.atan2(-fin(p && p.y), fin(p && p.x)) / D2R;
  }
  function norm360(deg) {
    var d = fin(deg); /* deep-local-98: norm360(Infinity) was NaN and poisoned sweep/arrival */
    return ((d % 360) + 360) % 360;
  }
  /* deep-local-98: a plane angle is 0..180 by definition; a huge
   * finite reading (1e308) echoed into the result, priced a
   * negative plane-change dv from sin(huge), and drawLive printed
   * it with toFixed(1) — a 309-digit label rebuilt every 250 ms. */
  function planeDegOf(v) { return Math.min(180, Math.abs(fin(v, 180))); }

  /* Plane-change cost at parking-orbit speed v (m/s):
   * dv = 2 v sin(angle/2). Real formula, live inputs. */
  function planeChangeDvMps(planeDeg, orbitSpeedMps) {
    return 2 * Math.max(0, fin(orbitSpeedMps)) * Math.sin(planeDegOf(planeDeg) * D2R / 2);
  }
  /* Circular orbit speed at altitude altKm above Earth. */
  function parkingSpeedMps(altKm) {
    var mu = SPINE_C.earthMuM3S2, R = SPINE_C.earthRadiusM;
    /* deep-local-98: altKm 1e308 overflowed R+alt*1000 to
     * Infinity and priced parking speed 0. Cap at a generous
     * 1e7 km (walkthrough orbitSpeed cap); legit 200 km exact. */
    var alt = Math.min(1e7, Math.max(0, fin(altKm, 200)));
    return Math.sqrt(mu / (R + alt * 1000));
  }

  /* Geometry for one mode ('now' | 'hold'). Inputs are live:
   * planeDeg for that launch epoch, Moon relative vectors (m,
   * inertial, Earth-centred) at launch and at estimated arrival.
   * The map is rotated so Moon-now sits on the right; arrival is
   * then ahead counterclockwise by the real ephemeris delta. */
  /* deep-local-93: optional pooled `out` (consume before reuse);
   * default fresh. Non-object input degrades to the same MISS as
   * NaN fields instead of throwing on input.moonNowRel. */
  function geometry(input, out) {
    var inp = (input && typeof input === 'object') ? input : {};
    var rot = angleOfRel(inp.moonNowRel);
    var arrivalDeg = norm360(angleOfRel(inp.moonArrivalRel) - rot);
    var planeDeg = planeDegOf(inp.planeDeg);
    /* Top-down projection of a ship at Moon distance in a plane
     * tilted by planeDeg: projected radius shrinks by cos(angle)
     * at maximum out-of-plane excursion — the visible miss. */
    var missFrac = Math.cos(Math.min(planeDeg, 89) * D2R);
    /* deep-local-101: a zero/missing Moon vector with plane 0
     * read INTERCEPT — fake success with no Moon state. */
    var moonDistM = Math.hypot(fin(inp.moonNowRel && inp.moonNowRel[0]), fin(inp.moonNowRel && inp.moonNowRel[1]), fin(inp.moonNowRel && inp.moonNowRel[2]));
    var moonValid = moonDistM > 0;
    var intercept = moonValid && planeDeg <= 5;
    var r = (out && typeof out === 'object') ? out : {};
    r.mode = typeof inp.mode === 'string' ? inp.mode.slice(0, 64) : undefined; /* deep-local-101: non-string mode dropped, shape kept */
    r.planeDeg = planeDeg;
    r.arrivalDeg = arrivalDeg;
    r.moonNowDeg = 0;
    r.missFrac = missFrac;
    r.intercept = intercept;
    r.verdict = intercept ? 'INTERCEPT' : 'MISS';
    r.dvMps = planeChangeDvMps(planeDeg, inp.orbitSpeedMps);
    r.moonDistKm = Math.min(Number.MAX_VALUE, moonDistM) / 1000;
    /* deep-local-101: flag only the invalid case so the valid
     * geometry shape stays bit-identical for pinned goldens. */
    if (moonValid) delete r.moonStateValid; else r.moonStateValid = false;
    return r;
  }

  function pt(cx, cy, r, degCCW) {
    var a = degCCW * D2R;
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  }
  /* deep-local-93: draw/drawLive run every 250 ms and pt() allocated
   * ~110 two-element arrays per draw (41+61 arc steps plus markers),
   * and every setLineDash allocated its pattern. Canvas copies dash
   * patterns (spec), and drawing never re-enters, so module
   * scratches are safe: _ptLoop is consumed per arc step, the named
   * points live for one draw call. Values identical to pt(). */
  var _ptLoop = [0, 0], _moonNowPt = [0, 0], _moonArrPt = [0, 0],
    _shipEndPt = [0, 0], _midPt = [0, 0], _shipPt = [0, 0],
    _moonEndPt = [0, 0], _shipLineEndPt = [0, 0];
  var DASH_NONE = [], DASH_44 = [4, 4], DASH_64 = [6, 4],
    DASH_33 = [3, 3], DASH_23 = [2, 3];
  function ptInto(out, cx, cy, r, degCCW) {
    var a = degCCW * D2R;
    out[0] = cx + r * Math.cos(a); out[1] = cy - r * Math.sin(a);
    return out;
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
    if (!ctx || !g || typeof g !== 'object' || !(w > 0) || !(h > 0) ||
        !Number.isFinite(w) || !Number.isFinite(h)) return g || null; /* deep-local-101 */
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

    var moonNow = ptInto(_moonNowPt, cx, cy, R, 0);
    var moonArr = ptInto(_moonArrPt, cx, cy, R, g.arrivalDeg);
    var endFrac = g.fuelShort ? g.apoFrac : g.missFrac;
    var shipEnd = ptInto(_shipEndPt, cx, cy, R * endFrac, g.arrivalDeg);

    /* Return arc first (under outbound): from arrival point,
     * continuing counterclockwise while falling back to Earth. */
    ctx.strokeStyle = g.intercept ? 'rgba(52,211,153,.55)' : 'rgba(251,146,60,.55)';
    ctx.setLineDash(DASH_44); ctx.lineWidth = 1.5;
    ctx.beginPath();
    var retSpan = 150;
    for (var i = 0; i <= 40; i++) {
      var f = i / 40;
      var p = ptInto(_ptLoop, cx, cy, (R * g.missFrac) * (1 - f) + 14 * f, g.arrivalDeg + retSpan * f);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    var retMid = ptInto(_midPt, cx, cy, R * 0.55, g.arrivalDeg + retSpan * 0.55);
    arrow(ctx, retMid[0], retMid[1], g.arrivalDeg + retSpan * 0.55 + 90, 6, accent);

    /* Outbound phasing arc: radius grows Earth -> Moon distance
     * while sweeping counterclockwise to the arrival angle. */
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2;
    if (!g.intercept) ctx.setLineDash(DASH_64);
    ctx.beginPath();
    var sweep = Math.max(g.arrivalDeg, 20);
    for (var j = 0; j <= 60; j++) {
      var fj = j / 60;
      var rj = 14 + (R * g.missFrac - 14) * Math.pow(fj, 0.8);
      var pj = ptInto(_ptLoop, cx, cy, rj, sweep * fj);
      if (j === 0) ctx.moveTo(pj[0], pj[1]); else ctx.lineTo(pj[0], pj[1]);
    }
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    var outMidF = 0.55;
    var outMid = ptInto(_midPt, cx, cy, 14 + (R * g.missFrac - 14) * Math.pow(outMidF, 0.8), sweep * outMidF);
    arrow(ctx, outMid[0], outMid[1], sweep * outMidF + 90, 7, accent);

    /* Earth */
    var eg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
    eg.addColorStop(0, '#7dd3fc'); eg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'Earth', cx - 20, cy + 4, '#e5e7eb', 'right');

    /* Moon now (ghost) + CCW arrow pointing up at right side */
    ctx.strokeStyle = '#d1d5db'; ctx.setLineDash(DASH_33); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(moonNow[0], moonNow[1], 8, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    arrow(ctx, moonNow[0], moonNow[1] - 16, 90, 7, '#e5e7eb');
    label(ctx, 'Moon now', moonNow[0], moonNow[1] + 24, '#e5e7eb');

    /* Moon at arrival (solid) */
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(moonArr[0], moonArr[1], 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath(); ctx.arc(moonArr[0] - 3, moonArr[1] - 2, 2, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'Moon at arrival (est. ~' + GUIDANCE_ESTIMATE_DAYS + ' d)', moonArr[0], moonArr[1] - 14, '#e5e7eb'); /* moon229 duration is an estimate range */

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
    var vx = bx + 18, vy = by + bh - 16;
    var L = bw - 34;
    var ang = Math.min(g.planeDeg, 89) * D2R;
    if (Math.sin(ang) * L > bh - 34) L = (bh - 34) / Math.sin(ang);
    var moonEnd = _moonEndPt; moonEnd[0] = vx + (bw - 34); moonEnd[1] = vy;
    var shipLineEnd = _shipLineEndPt;
    shipLineEnd[0] = vx + L * Math.cos(ang); shipLineEnd[1] = vy - L * Math.sin(ang);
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
    label(ctx, (Number.isFinite(g.planeDeg) ? g.planeDeg : 180).toFixed(1) + '°', vx + 30, vy - 8, accent, 'left'); /* deep-local-101 */
    ctx.font = '10px system-ui,sans-serif';
    /* plane lines unlabelled: angle number only (deep-local-19) */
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
    var R = SPINE_C.earthRadiusM;
    var f = Math.log(1 + Math.max(0, fin(distM)) / R) / Math.log(1 + Math.max(1, fin(moonDistM, 384400000)) / R);
    return Math.min(1.18, Math.max(0, f));
  }
  /* Max apoapsis reachable with dvAvailableMps burned prograde at
   * parking perigee (vis-viva). Real physics, live inputs: a fuel-
   * short ship climbs to this apoapsis, turns around, falls back. */
  function reachableApoKm(dvAvailableMps, parkingAltKm) {
    var mu = SPINE_C.earthMuM3S2, rp = SPINE_C.earthRadiusM + Math.min(1e7, Math.max(0, fin(parkingAltKm, 200))) * 1000; /* deep-local-98 */
    var v = Math.sqrt(mu / rp) + Math.max(0, fin(dvAvailableMps));
    var denom = 2 / rp - v * v / mu;
    if (denom <= 0) return Infinity; /* escape energy */
    var a = 1 / denom;
    return (2 * a - rp) / 1000; /* apoapsis radius km from Earth centre */
  }
  /* deep-local-93: optional pooled `out` (consume before reuse —
   * the 250 ms caller draws + labels synchronously); default
   * fresh. The ship sub-object is pooled per-out via WeakMap so
   * `ship: null` (no shipRel) keeps its exact shape without
   * losing the scratch. Captured-phase check was an array literal
   * + includes() allocated every call. NaN dvAvailableMps used to
   * read as FUEL SHORT (apo of a 0 m/s burn < Moon distance) —
   * non-finite dv is now "unknown", like a missing one, and the
   * plane verdict decides. Same for non-finite parking/target/
   * orbit-speed fields echoed into the result. */
  var _shipScratch = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  /* deep-local-124 planner verdict: INTERCEPT used to mean
   * plane<=5 deg alone — a ship that could reach the Moon but
   * not capture/return, or already returning, read INTERCEPT.
   * One verdict law: Moon state, captured, returning, fuel
   * reach, round-trip dv margin, plane — in that order. */
  function remainingRequiredMps(phase,total,upperStageTli){ /* deep-local-128/229 phase-true remaining Dragon price (est) */
    if(total==null)return null; var ph=String(phase||'pad');
    /* moon229: return-wait/TEI need ~270-340 m/s TEI + MCC,
     * but the return- prefix cap (100) shadowed the 350
     * branch, so a 150 m/s ship read fuel-OK in lunar orbit.
     * Arrival still owes capture (~270) + TEI (~340). */
    if(ph==='return-wait'||ph==='return-tei-armed'||ph==='return-tei')return Math.min(total,380);
    if(ph==='return-transfer'||ph==='return-deorbit')return Math.min(total,250);
    if(ph.indexOf('return-')===0||ph==='earth-entry')return Math.min(total,100);
    if(ph==='lunar-orbit')return Math.min(total,380);
    if(ph==='arrival')return Math.min(total,650);
    if(ph==='lunar-circularise')return Math.min(total,950);
    if(ph==='transfer')return Math.min(total,650);
    if(ph==='final')return Math.min(total,800);
    if(ph==='departure'||ph==='phasing'||ph==='phase-adjust')return Math.min(total,950);
    /* moon229 settings Heavy kit1683/reserve18: stage 2 flies
     * TLI (~3,132 m/s), Dragon owes phasing+capture+TEI
     * (~950). Pricing Dragon dv (~997) against the 4,082
     * total read FUEL SHORT / margin -3,085 at TLI wait.
     * upperStageTli input lets the pad caller say so; the
     * tli phases themselves are unambiguous. */
    if(ph==='upper-stage-tli-wait'||ph==='upper-stage-tli'||upperStageTli)return Math.min(total,950);
    return total; }
  function plannerVerdict(o) {
    var inp = (o && typeof o === 'object') ? o : {};
    var phase = typeof inp.phase === 'string' ? inp.phase : 'pad';
    var planeDeg = planeDegOf(inp.planeDeg);
    var dvAvail = typeof inp.dvAvailableMps === 'number' && Number.isFinite(inp.dvAvailableMps) ? Math.max(0, inp.dvAvailableMps) : null;
    var dvReqTotal = typeof inp.dvRequiredMps === 'number' && Number.isFinite(inp.dvRequiredMps) && inp.dvRequiredMps > 0 ? inp.dvRequiredMps : null; var dvReq = remainingRequiredMps(phase,dvReqTotal,inp.upperStageTli);
    var margin = dvAvail != null && dvReq != null ? dvAvail - dvReq : (dvAvail!=null&&['departure','phasing','final','transfer','phase-adjust'].includes(phase)?dvAvail-950:null); /* deep-local-150 underway floor */
    var returning = phase.indexOf('return-') === 0 || phase === 'earth-entry';
    var verdict, intercept = false;
    if (!inp.moonValid) verdict = 'MISS — no Moon state';
    /* moon229: return-wait read IN LUNAR ORBIT (captured set
     * included it) and arrival (hyperbolic, not captured)
     * did too. Returning wins; wait phases say waiting. */
    else if (phase === 'return-wait' || phase === 'return-tei-armed')
      verdict = 'RETURNING — waiting for TEI window';
    else if (returning) verdict = 'RETURNING — Earth entry ahead';
    else if (inp.captured) { verdict = 'IN LUNAR ORBIT'; intercept = true; }
    else if (inp.fuelShort) verdict = 'FUEL SHORT — falls back';
    else if (margin != null && margin < 0) verdict = 'INSUFFICIENT Δv — cannot complete round trip';
    else if (planeDeg > 5) verdict = 'MISS — plane misaligned, no lunar orbit';
    else { verdict = dvAvail == null ? 'INTERCEPT — plane only, Δv unpriced' : 'INTERCEPT'; intercept = true; }
    return { verdict: verdict, intercept: intercept, planeOk: planeDeg <= 5,
      fuelOk: !inp.fuelShort && (margin == null || margin >= 0),
      dvMarginMps: margin, dvRequiredMps: dvReq, returning: returning };
  }
  function liveGeometry(input, out) {
    var inp = (input && typeof input === 'object') ? input : {};
    var moonDeg = angleOfRel(inp.moonNowRel);
    var arrivalDeg = angleOfRel(inp.moonArrivalRel);
    var moonDistM = Math.hypot(fin(inp.moonNowRel && inp.moonNowRel[0]), fin(inp.moonNowRel && inp.moonNowRel[1]), fin(inp.moonNowRel && inp.moonNowRel[2]));
    var planeDeg = planeDegOf(inp.planeDeg);
    var phase = typeof inp.phase === 'string' && inp.phase ? inp.phase.slice(0, 64) : 'pad'; /* deep-local-98: unbounded phase string retained in pooled result */
    var moonValid = moonDistM > 0; /* deep-local-101 */
    var captured = moonValid && (phase === 'lunar-orbit' ||
      phase === 'lunar-circularise'); /* moon229 arrival/return-wait are not captured */
    var parkingAltKm = typeof inp.parkingAltKm === 'number' && Number.isFinite(inp.parkingAltKm) && inp.parkingAltKm > 0
      ? Math.min(1e7, inp.parkingAltKm) : 200; /* deep-local-98: negative/huge alt echoed and priced 0 speed */
    var dvAvailableMps = typeof inp.dvAvailableMps === 'number' && Number.isFinite(inp.dvAvailableMps)
      ? Math.max(0, inp.dvAvailableMps) : null; /* deep-local-98/101: '' coerced to 0 and read FUEL SHORT */
    var apoKm = reachableApoKm(dvAvailableMps, parkingAltKm);
    var moonDistKm0 = moonDistM / 1000;
    var shipDistKm0=inp.shipRel?Math.hypot(fin(inp.shipRel[0]),fin(inp.shipRel[1]),fin(inp.shipRel[2]))/1000:0; var underway=(phase==='departure'||phase==='phasing'||phase==='final'||phase==='transfer'||phase==='phase-adjust'||phase==='upper-stage-tli-wait'||phase==='upper-stage-tli'||phase==='arrival'||phase==='lunar-orbit'||phase==='lunar-circularise'||phase.indexOf('return-')===0||phase==='earth-entry'||!!inp.upperStageTli); /* moon229 arrival/return energy already bought */ var fuelShort = !captured && !underway && dvAvailableMps != null && Math.max(apoKm,shipDistKm0) < moonDistKm0; /* deep-local-128/229 S2 TLI energy is not Dragon dv */
    var planner = plannerVerdict({ moonValid: moonValid, captured: captured,
      fuelShort: fuelShort, planeDeg: planeDeg, phase: phase,
      upperStageTli: !!inp.upperStageTli,
      dvAvailableMps: dvAvailableMps, dvRequiredMps: inp.dvRequiredMps });
    var intercept = planner.intercept; /* deep-local-124 */
    var r = (out && typeof out === 'object') ? out : {};
    var ship = null;
    if (inp.shipRel) {
      var sd = Math.hypot(fin(inp.shipRel[0]), fin(inp.shipRel[1]), fin(inp.shipRel[2]));
      if (out && _shipScratch) {
        ship = _shipScratch.get(r);
        if (!ship) { ship = {}; _shipScratch.set(r, ship); }
      } else ship = {};
      ship.deg = angleOfRel(inp.shipRel);
      ship.frac = schematicFrac(sd, moonDistM);
      ship.distKm = Math.min(Number.MAX_VALUE, sd) / 1000; /* deep-local-101 */
    }
    var orbitSpeedMps = typeof inp.orbitSpeedMps === 'number' && Number.isFinite(inp.orbitSpeedMps) && inp.orbitSpeedMps > 0
      ? inp.orbitSpeedMps : parkingSpeedMps(parkingAltKm); /* deep-local-98: negative speed priced negative dv */
    r.live = true;
    r.phase = phase;
    r.planeDeg = planeDeg;
    r.intercept = intercept;
    r.verdict = planner.verdict; /* deep-local-124 one planner law */
    r.planner = planner;
    r.dvRequiredMps = planner.dvRequiredMps;
    r.dvMarginMps = planner.dvMarginMps;
    r.moonStateValid = moonValid;
    r.fuelPriced = dvAvailableMps != null; /* deep-local-101: dv-unknown INTERCEPT is plane-only */
    r.fuelShort = fuelShort;
    r.dvAvailableMps = dvAvailableMps;
    r.reachableApoKm = apoKm === Infinity ? null : apoKm;
    r.apoFrac = fuelShort ? schematicFrac(apoKm * 1000, moonDistM) : null;
    r.moonDeg = moonDeg;
    r.arrivalDeg = arrivalDeg;
    r.arrivalAheadDeg = norm360(arrivalDeg - moonDeg);
    r.missFrac = Math.cos(Math.min(planeDeg, 89) * D2R);
    r.ship = ship;
    r.parkingAltKm = parkingAltKm;
    r.targetLunarOrbitKm = typeof inp.targetLunarOrbitKm === 'number' && Number.isFinite(inp.targetLunarOrbitKm) && inp.targetLunarOrbitKm > 0
      ? Math.min(1e7, inp.targetLunarOrbitKm) : 0; /* deep-local-101 */
    r.dvMps = planeChangeDvMps(planeDeg, orbitSpeedMps);
    r.moonDistKm = Math.min(Number.MAX_VALUE, moonDistM) / 1000; /* deep-local-101 */
    r.shipMoonKm = inp.shipRel ? Math.hypot(
      fin(inp.shipRel[0]) - fin(inp.moonNowRel && inp.moonNowRel[0]), fin(inp.shipRel[1]) - fin(inp.moonNowRel && inp.moonNowRel[1]),
      fin(inp.shipRel[2]) - fin(inp.moonNowRel && inp.moonNowRel[2])) / 1000 : null;
    return r;
  }
  function drawLive(ctx, w, h, g) {
    if (!ctx || !g || typeof g !== 'object' || !(w > 0) || !(h > 0) ||
        !Number.isFinite(w) || !Number.isFinite(h)) return g || null; /* deep-local-101 */
    var accent = g.intercept ? '#34d399' : '#fb923c';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#060b18'; ctx.fillRect(0, 0, w, h);
    ctx.font = '11px system-ui,sans-serif';
    var cx = w * 0.50, cy = h * 0.40;
    var R = Math.min(w * 0.34, h * 0.34);
    var moonNow = ptInto(_moonNowPt, cx, cy, R, g.moonDeg);
    var moonArr = ptInto(_moonArrPt, cx, cy, R, g.arrivalDeg);
    var endFrac = g.fuelShort ? g.apoFrac : g.missFrac;
    var shipEnd = ptInto(_shipEndPt, cx, cy, R * endFrac, g.arrivalDeg);
    var startDeg = g.ship ? g.ship.deg : g.moonDeg - 40;
    var startFrac = g.ship ? Math.max(g.ship.frac, 0.10) : 0.10;
    /* Moon orbit ring + CCW direction */
    ctx.strokeStyle = 'rgba(59,130,246,.75)'; ctx.lineWidth = 1.5; ctx.setLineDash(DASH_NONE);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    /* Earth parking orbit dotted */
    ctx.strokeStyle = 'rgba(125,211,252,.8)'; ctx.setLineDash(DASH_23); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(20, R * 0.16), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash(DASH_NONE);
    /* Return / fallback arc (dotted): intercept returns after lunar
     * orbit; miss falls back without ever joining it. */
    ctx.strokeStyle = g.intercept ? 'rgba(52,211,153,.55)' : 'rgba(239,68,68,.65)';
    ctx.setLineDash(DASH_44); ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var i = 0; i <= 40; i++) {
      var f = i / 40;
      var p = ptInto(_ptLoop, cx, cy, (R * endFrac) * (1 - f) + 14 * f, g.arrivalDeg + 150 * f);
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    var retMid = ptInto(_midPt, cx, cy, R * 0.55, g.arrivalDeg + 82);
    arrow(ctx, retMid[0], retMid[1], g.arrivalDeg + 172, 6, accent);
    /* Outbound projected path dotted from ship dot / pad */
    var sweep = norm360(g.arrivalDeg - startDeg); if (sweep < 20) sweep += 360;
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.setLineDash(DASH_64);
    ctx.beginPath();
    for (var j = 0; j <= 60; j++) {
      var fj = j / 60;
      var rj = R * (startFrac + (endFrac - startFrac) * Math.pow(fj, 0.8));
      var pj = ptInto(_ptLoop, cx, cy, rj, startDeg + sweep * fj);
      if (j === 0) ctx.moveTo(pj[0], pj[1]); else ctx.lineTo(pj[0], pj[1]);
    }
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    var outMid = ptInto(_midPt, cx, cy, R * (startFrac + (endFrac - startFrac) * 0.62), startDeg + sweep * 0.55);
    arrow(ctx, outMid[0], outMid[1], startDeg + sweep * 0.55 + 90, 7, accent);
    /* Target lunar orbit dotted circle at chosen x km (schematic
     * radius, real label; 0 = elliptical capture). */
    var tKm = g.targetLunarOrbitKm;
    var tR = tKm > 0 ? Math.max(11, Math.min(26, 9 + Math.log10(tKm) * 5)) : 18;
    ctx.strokeStyle = '#e5e7eb'; ctx.setLineDash(DASH_33); ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (tKm > 0) ctx.arc(moonArr[0], moonArr[1], tR, 0, Math.PI * 2);
    else ctx.ellipse(moonArr[0], moonArr[1], tR * 1.5, tR * 0.7, -0.5, 0, Math.PI * 2);
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    /* Earth */
    var eg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
    eg.addColorStop(0, '#7dd3fc'); eg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'Earth', cx - 20, cy + 4, '#e5e7eb', 'right');
    /* Moon live dot + CCW arrow tangent */
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(moonNow[0], moonNow[1], 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath(); ctx.arc(moonNow[0] - 3, moonNow[1] - 2, 2, 0, Math.PI * 2); ctx.fill();
    arrow(ctx, moonNow[0] + Math.cos((g.moonDeg + 90) * D2R) * 16,
      moonNow[1] - Math.sin((g.moonDeg + 90) * D2R) * 16, g.moonDeg + 90, 7, '#e5e7eb');
    label(ctx, 'Moon', moonNow[0], moonNow[1] + 24, '#e5e7eb');
    /* Projected intercept point */
    ctx.strokeStyle = '#d1d5db'; ctx.setLineDash(DASH_33);
    ctx.beginPath(); ctx.arc(moonArr[0], moonArr[1], 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash(DASH_NONE);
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
      var sd = ptInto(_shipPt, cx, cy, R * g.ship.frac, g.ship.deg);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(sd[0], sd[1], 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sd[0], sd[1], 8, 0, Math.PI * 2); ctx.stroke();
    }
    /* Side-view wedge at live angle (reuse draw() inset geometry) */
    var bx = 8, by = h - 86, bw = Math.min(150, w * 0.42), bh = 78;
    ctx.fillStyle = 'rgba(10,16,32,.92)'; ctx.strokeStyle = 'rgba(147,197,253,.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8); else ctx.rect(bx, by, bw, bh);
    ctx.fill(); ctx.stroke();
    var vx = bx + 18, vy = by + bh - 16, L = bw - 34;
    var ang = Math.min(g.planeDeg, 89) * D2R;
    if (Math.sin(ang) * L > bh - 34) L = (bh - 34) / Math.sin(ang);
    var moonEnd = _moonEndPt; moonEnd[0] = vx + (bw - 34); moonEnd[1] = vy;
    var shipLineEnd = _shipLineEndPt;
    shipLineEnd[0] = vx + L * Math.cos(ang); shipLineEnd[1] = vy - L * Math.sin(ang);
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
    label(ctx, (Number.isFinite(g.planeDeg) ? g.planeDeg : 180).toFixed(1) + '°', vx + 30, vy - 8, accent, 'left'); /* deep-local-101 */
    ctx.font = '10px system-ui,sans-serif';
    /* plane lines unlabelled: angle number only (deep-local-19) */
    return g;
  }


  /* ---- 242 laneF: ANY-mission designer map ----
   * The live map above is the flown Moon geometry. This is the
   * design-time map for every walkthrough choice (Earth /
   * Moon / Mars / manual / any registry body) with the
   * designed craft: trajectory reach from the ship's real
   * delta-v (vis-viva apoapsis), capture/return shortfall,
   * and the honest fallback (parking orbit, falls back to
   * Earth, escape with capture unpriced). Distances drawn
   * schematic; delta-v, reach and verdicts are priced.
   * Warn-and-allow: a short design still draws its real
   * reach and turnaround, never a faked arrival. */
  function missionGeometry(input) {
    var inp = (input && typeof input === 'object') ? input : {};
    var dest = typeof inp.destination === 'string' && inp.destination
      ? inp.destination.slice(0, 64) : 'earth';
    var kind = dest === 'earth' ? 'earth-orbit'
      : dest === 'moon' || dest === 'mars' || dest === 'manual'
      ? dest : 'other';
    var targetName = typeof inp.targetName === 'string' && inp.targetName
      ? inp.targetName.slice(0, 48)
      : kind === 'moon' ? 'Moon' : kind === 'mars' ? 'Mars'
      : kind === 'earth-orbit' ? 'Earth parking orbit'
      : kind === 'manual' ? 'Manual arrival'
      : dest.charAt(0).toUpperCase() + dest.slice(1);
    var dvShip = typeof inp.dvAvailableMps === 'number' &&
      Number.isFinite(inp.dvAvailableMps)
      ? Math.max(0, inp.dvAvailableMps) : null;
    /* Stage-2 TLI delta-v is system energy, not ship delta-v:
     * it buys departure reach, capture still owes ship dv. */
    var dvStage = typeof inp.dvStageMps === 'number' &&
      Number.isFinite(inp.dvStageMps)
      ? Math.max(0, inp.dvStageMps) : 0;
    var dvNeeded = typeof inp.dvNeededMps === 'number' &&
      Number.isFinite(inp.dvNeededMps) && inp.dvNeededMps > 0
      ? inp.dvNeededMps : null;
    var dvDeparture = typeof inp.dvDepartureMps === 'number' &&
      Number.isFinite(inp.dvDepartureMps) && inp.dvDepartureMps > 0
      ? inp.dvDepartureMps : null;
    var parkingAltKm = typeof inp.parkingAltKm === 'number' &&
      Number.isFinite(inp.parkingAltKm) && inp.parkingAltKm > 0
      ? Math.min(1e7, inp.parkingAltKm) : 200;
    var liftOk = inp.liftOk !== false;
    var targetDistKm = kind === 'moon' ? 384400
      : kind === 'mars' ? 225000000 /* schematic mean distance */
      : null;
    var apoKm = dvShip == null ? null
      : reachableApoKm(dvShip + dvStage, parkingAltKm);
    var escape = apoKm === Infinity;
    var reachFrac, verdict, reachable = false, fallback;
    if (!liftOk) {
      reachFrac = 0.16; fallback = 'may not reach parking orbit';
      verdict = 'TOO HEAVY — ' + fallback;
    } else if (kind === 'earth-orbit') {
      reachFrac = 1; reachable = true;
      fallback = 'deorbit burn brings you home';
      verdict = 'EARTH ORBIT — parking ring is the destination';
    } else if (kind === 'manual') {
      reachFrac = dvShip == null ? 0.3
        : Math.min(1, 0.16 + 0.84 * Math.min(1, dvShip / 3226));
      fallback = 'guidance will not capture — you fly arrival';
      verdict = 'MANUAL — ' + fallback;
    } else if (dvShip == null) {
      reachFrac = 0.16; fallback = 'delta-v unpriced';
      verdict = 'UNPRICED — check the design entries';
    } else if (dvDeparture != null && dvShip + dvStage < dvDeparture) {
      /* Fuel short of departure: real apoapsis, then fall back. */
      reachFrac = kind === 'moon' && apoKm != null && isFinite(apoKm)
        ? Math.max(0.16, Math.min(0.98, apoKm / targetDistKm))
        : Math.max(0.16, Math.min(0.9,
            (dvShip + dvStage) / dvDeparture));
      fallback = 'falls back toward Earth';
      verdict = 'FUEL SHORT — turnaround, ' + fallback;
    } else if (dvNeeded != null && dvShip < dvNeeded) {
      reachFrac = 1;
      fallback = kind === 'other'
        ? 'escape priced only — capture unproven'
        : 'reaches ' + targetName + ', capture/return short';
      verdict = (kind === 'mars' ? 'ESCAPES EARTH — '
        : kind === 'other' ? 'ESCAPE ONLY — ' : 'REACHES ' +
          targetName.toUpperCase() + ' — ') + fallback;
    } else if (kind === 'mars' || kind === 'other') {
      reachFrac = 1;
      fallback = 'capture/return not proven at this design';
      verdict = 'Δv PRICED — ' + fallback;
    } else {
      reachFrac = 1; reachable = true;
      fallback = 'capture + return funded';
      verdict = 'INTERCEPT — ' + fallback;
    }
    return { destination: dest, kind: kind, targetName: targetName,
      verdict: verdict, reachable: reachable, intercept: reachable,
      reachFrac: reachFrac, fallback: fallback, liftOk: liftOk,
      dvAvailableMps: dvShip, dvStageMps: dvStage,
      dvNeededMps: dvNeeded, dvDepartureMps: dvDeparture,
      dvMarginMps: dvShip != null && dvNeeded != null
        ? dvShip - dvNeeded : null,
      parkingAltKm: parkingAltKm, targetDistKm: targetDistKm,
      reachableApoKm: apoKm === Infinity ? null : apoKm,
      escapeEnergy: escape };
  }
  function drawMission(ctx, w, h, g) {
    if (!ctx || !g || typeof g !== 'object' || !(w > 0) ||
        !(h > 0) || !Number.isFinite(w) || !Number.isFinite(h))
      return g || null;
    var accent = g.reachable ? '#34d399' : '#fb923c';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#060b18'; ctx.fillRect(0, 0, w, h);
    ctx.font = '11px system-ui,sans-serif';
    var cx = w * 0.24, cy = h * 0.62;
    var R = Math.min(w * 0.56, h * 0.52);
    /* Parking ring (real destination for Earth/manual). */
    ctx.strokeStyle = 'rgba(125,211,252,.85)';
    ctx.setLineDash(DASH_23); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.22, 0, Math.PI * 2);
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    label(ctx, 'parking ' + Math.round(g.parkingAltKm) + ' km',
      cx + 42, cy + R * 0.22 + 13, '#7dd3fc');
    /* Target ring + body (schematic distance). */
    var tx = cx + R, ty = cy - R * 0.42;
    if (g.kind !== 'earth-orbit' && g.kind !== 'manual') {
      ctx.strokeStyle = 'rgba(59,130,246,.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = g.kind === 'mars' ? '#f97316' : '#e5e7eb';
      ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, g.targetName, tx, ty + 24, '#e5e7eb');
    }
    /* Outbound arc scaled by priced reach; fallback arc home. */
    var endDeg = 25, endR = R * Math.max(0.16, g.reachFrac);
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2;
    ctx.setLineDash(DASH_64);
    ctx.beginPath();
    for (var j = 0; j <= 48; j++) {
      var fj = j / 48;
      var rj = R * 0.22 + (endR - R * 0.22) * Math.pow(fj, 0.85);
      var pj = ptInto(_ptLoop, cx, cy, rj, -35 + (endDeg + 35) * fj);
      if (j === 0) ctx.moveTo(pj[0], pj[1]);
      else ctx.lineTo(pj[0], pj[1]);
    }
    ctx.stroke(); ctx.setLineDash(DASH_NONE);
    var end = ptInto(_shipEndPt, cx, cy, endR, endDeg);
    arrow(ctx, end[0], end[1], endDeg + 90, 7, accent);
    if (!g.reachable && g.kind !== 'manual') {
      ctx.strokeStyle = 'rgba(239,68,68,.7)';
      ctx.setLineDash(DASH_44); ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var i = 0; i <= 40; i++) {
        var f = i / 40;
        var p = ptInto(_ptLoop, cx, cy,
          endR * (1 - f) + R * 0.22 * f, endDeg + 130 * f);
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke(); ctx.setLineDash(DASH_NONE);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(end[0] - 6, end[1] - 6);
      ctx.lineTo(end[0] + 6, end[1] + 6);
      ctx.moveTo(end[0] + 6, end[1] - 6);
      ctx.lineTo(end[0] - 6, end[1] + 6);
      ctx.stroke();
      if (g.reachableApoKm != null && g.kind === 'moon')
        label(ctx, 'turnaround ' +
          Math.round(g.reachableApoKm).toLocaleString() + ' km',
          Math.max(64, Math.min(w - 64, end[0])), end[1] - 14,
          '#ef4444');
    }
    /* Earth */
    var eg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
    eg.addColorStop(0, '#7dd3fc'); eg.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'Earth', cx - 20, cy + 4, '#e5e7eb', 'right');
    /* Top labels only: verdict + delta-v margin, shrunk to
     * fit the phone width instead of clipping. */
    var fitLabel = function (text, y, color, bold) {
      var size = bold ? 12 : 11;
      ctx.font = (bold ? 'bold ' : '') + size +
        'px system-ui,sans-serif';
      while (size > 8 && ctx.measureText &&
          ctx.measureText(text).width > w - 12) {
        size -= 0.5;
        ctx.font = (bold ? 'bold ' : '') + size +
          'px system-ui,sans-serif';
      }
      label(ctx, text, w / 2, y, color);
    };
    fitLabel((g.reachable ? '✓ ' : '✕ ') + g.verdict, 15,
      accent, true);
    if (g.dvAvailableMps != null)
      fitLabel('Δv ' +
        Math.round(g.dvAvailableMps).toLocaleString() +
        (g.dvStageMps ? '+' +
          Math.round(g.dvStageMps).toLocaleString() + ' stage2' : '') +
        (g.dvNeededMps != null ? ' / ' +
          Math.round(g.dvNeededMps).toLocaleString() +
          ' m/s · margin ' +
          (g.dvMarginMps >= 0 ? '+' : '') +
          Math.round(g.dvMarginMps).toLocaleString() : ' m/s') +
        ' · schematic', 30, '#cbd5e1', false);
    return g;
  }

  return {
    GUIDANCE_ESTIMATE_DAYS: GUIDANCE_ESTIMATE_DAYS,
    GUIDANCE_ESTIMATE_RANGE_DAYS: GUIDANCE_ESTIMATE_RANGE_DAYS,
    MISSION_ESTIMATE_RANGE_DAYS: MISSION_ESTIMATE_RANGE_DAYS,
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
    plannerVerdict: plannerVerdict, remainingRequiredMps: remainingRequiredMps,
    drawLive: drawLive,
    /*242 laneF any-mission designer map*/
    missionGeometry: missionGeometry, drawMission: drawMission
  };
});
