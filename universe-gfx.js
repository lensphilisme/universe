/* universe-gfx.js — GPU / graphics quality engine for the Universe app.
 *
 * Classic script, no dependencies. In the browser it publishes
 * window.UniverseGfx; under Node it also sets module.exports (and
 * globalThis.UniverseGfx), so tests can import it for its side effect
 * exactly like universe-env.js. THREE is never imported here: callers pass
 * it in where a material/renderer helper needs it, and every such helper
 * guards its absence (returns null) instead of throwing.
 *
 * Scope: quality-mode table + deterministic auto-selection, an adaptive
 * render-resolution controller (render scale only — it never touches the
 * fixed physics timestep), WebGL/WebGPU context-loss recovery, a
 * Rayleigh+Mie atmosphere with an analytic multiple-scattering term
 * (JS + GLSL), volumetric-cloud density (JS) and ray-march shader (GLSL),
 * ACES tonemapping + exposure adaptation, Gerstner ocean sampling, PBR
 * spacecraft material presets, FXAA/TAA helpers, and a progressive
 * priority asset loader with injectable fetch.
 *
 * QUALITY TABLE IS NOT APPLIED (Batch 8 neutralisation): nothing in
 * the app applies QUALITY_MODES / autoSelectQuality to the renderer.
 * The live quality system is the app.js SETTINGS presets
 * (auto/cinematic/balanced/performance) driving UniverseRuntime's
 * governor; this table's tier names (balanced, cinematic, ...) collide
 * with those preset names but mean different things, so never read a
 * tier name from here as the app's current quality. The table and
 * autoSelectQuality remain as a tested, deterministic reference only
 * (QUALITY_APPLIED is false). The part of this module the app does use
 * is attachContextLossRecovery (wired in universe-integration.js).
 *
 * Honest scope: the atmosphere is single scattering plus a fitted
 * multiple-scattering approximation (named where it lives), not a
 * precomputed radiative-transfer LUT; the cloud shader is a bounded
 * ray march with a short light march, not a full volumetric solve.
 * GLSL strings target WebGL2 via THREE ShaderMaterial (GLSL ES 1.00
 * syntax, which THREE up-converts); uniforms are declared in each string
 * and must not be redeclared by the including shader.
 */
(function (root) {
'use strict';

/* ---------- small helpers ---------- */
function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
function clamp01(x) { return clamp(x, 0, 1); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(edge0, edge1, x) {
  var t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
function num(v, fallback) {
  var n = (v === undefined || v === null) ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function opts(o) { return (o && typeof o === 'object') ? o : {}; }
var D2R = Math.PI / 180;

/* ======================================================================
 * Quality modes
 * ======================================================================
 * One row per tier. pixelRatioCap/Min bound the adaptive controller;
 * cloudSteps is the volumetric ray-march step budget (0 would disable
 * clouds; even Compatibility keeps a token march so the sky still reads);
 * fluidGrid is cells per side for any grid fluid/plume solve;
 * shadowMapSize is the directional shadow map edge in texels; aaMode is
 * 'none' | 'fxaa' | 'taa'; anisotropy is the texture anisotropy cap
 * (clamp to renderer.capabilities.getMaxAnisotropy() at apply time);
 * starCountFactor multiplies the base starfield count.
 */
var QUALITY_MODES = {
  compatibility: {
    id: 'compatibility', name: 'Compatibility',
    pixelRatioCap: 1.0, pixelRatioMin: 0.5,
    cloudSteps: 12, cloudLightSteps: 2,
    fluidGrid: 64, shadowMapSize: 512,
    aaMode: 'none', anisotropy: 1, starCountFactor: 0.25
  },
  mobile: {
    id: 'mobile', name: 'Mobile',
    pixelRatioCap: 1.5, pixelRatioMin: 0.6,
    cloudSteps: 24, cloudLightSteps: 3,
    fluidGrid: 96, shadowMapSize: 1024,
    aaMode: 'fxaa', anisotropy: 4, starCountFactor: 0.5
  },
  balanced: {
    id: 'balanced', name: 'Balanced',
    pixelRatioCap: 1.75, pixelRatioMin: 0.75,
    cloudSteps: 48, cloudLightSteps: 4,
    fluidGrid: 128, shadowMapSize: 2048,
    aaMode: 'taa', anisotropy: 8, starCountFactor: 1.0
  },
  ultra: {
    id: 'ultra', name: 'Ultra',
    pixelRatioCap: 2.5, pixelRatioMin: 1.0,
    cloudSteps: 96, cloudLightSteps: 6,
    fluidGrid: 256, shadowMapSize: 4096,
    aaMode: 'taa', anisotropy: 16, starCountFactor: 2.0
  },
  cinematic: {
    id: 'cinematic', name: 'Cinematic',
    pixelRatioCap: 3.0, pixelRatioMin: 1.25,
    cloudSteps: 160, cloudLightSteps: 8,
    fluidGrid: 512, shadowMapSize: 8192,
    aaMode: 'taa', anisotropy: 16, starCountFactor: 3.0
  }
};
var QUALITY_ORDER = ['compatibility', 'mobile', 'balanced', 'ultra', 'cinematic'];
/* Machine-readable form of the header note: this table is reference
 * only and is not applied anywhere. See universe-integration.js. */
var QUALITY_APPLIED = false;

/* Resolve an id / display name / mode object to a table row.
 * Unknown input falls back to Balanced rather than throwing. */
function getQualityMode(mode) {
  if (mode && typeof mode === 'object' && QUALITY_MODES[mode.id]) {
    return QUALITY_MODES[mode.id];
  }
  var key = String(mode === undefined || mode === null ? '' : mode)
    .trim().toLowerCase();
  return QUALITY_MODES[key] || QUALITY_MODES.balanced;
}

/* Deterministic quality selection from device signals:
 *   { webgpu, mobile, deviceMemory (GiB, navigator.deviceMemory),
 *     hardwareConcurrency, screenPixels (width*height) }
 * Same signals in -> same mode id out; no clocks, no randomness, no
 * user-agent sniffing. Missing signals get neutral defaults (memory and
 * cores are not exposed by every browser, so absence must not read as
 * "weak device"). Returns a mode id string; look the row up with
 * getQualityMode(). Mobile devices are capped at Balanced: sustained
 * thermal limits, not peak GPU, are the binding constraint there. */
function autoSelectQuality(signals) {
  var s = opts(signals);
  var memory = num(s.deviceMemory, 4);          // GiB, neutral default
  var cores = num(s.hardwareConcurrency, 4);
  var pixels = num(s.screenPixels, 1920 * 1080);

  if (s.mobile) {
    if (memory <= 2 || cores <= 2) return 'compatibility';
    if (memory >= 6 && cores >= 8) return 'balanced';
    return 'mobile';
  }

  var score = 0;
  if (s.webgpu) score += 2;                     // modern GPU path present
  if (memory >= 8) score += 2;
  else if (memory >= 4) score += 1;
  else if (memory <= 2) score -= 2;
  if (cores >= 12) score += 2;
  else if (cores >= 8) score += 1;
  else if (cores <= 2) score -= 2;
  /* Pixel load works against the tier: a 4K panel costs ~4x the fill of
   * 1080p at the same pixel ratio, so it must earn its tier elsewhere. */
  if (pixels > 6000000) score -= 1;
  else if (pixels <= 2200000) score += 1;

  if (score >= 6) return 'cinematic';
  if (score >= 4) return 'ultra';
  if (score >= 1) return 'balanced';
  if (score >= -2) return 'mobile';
  return 'compatibility';
}

/* Apply a mode's static settings to a THREE renderer. THREE is passed in
 * by the caller; without a renderer this is a no-op returning null.
 * Returns the mode row actually applied. Dynamic pixel ratio afterwards
 * belongs to the adaptive controller, bounded by the same row. */
function applyQualityToRenderer(THREE, renderer, mode, devicePixelRatio) {
  if (!renderer || typeof renderer.setPixelRatio !== 'function') return null;
  var q = getQualityMode(mode);
  var dpr = num(devicePixelRatio,
    (typeof root !== 'undefined' && root.devicePixelRatio) || 1);
  renderer.setPixelRatio(Math.min(dpr, q.pixelRatioCap));
  if (renderer.shadowMap) {
    renderer.shadowMap.enabled = q.shadowMapSize > 0;
    if (THREE && THREE.PCFSoftShadowMap !== undefined && q.id !== 'compatibility') {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }
  return q;
}

/* ======================================================================
 * Adaptive resolution controller
 * ======================================================================
 * Watches frame times, keeps an FPS exponential moving average, and steps
 * the render pixel ratio down when the EMA stays under the low threshold
 * and back up when it recovers past the high threshold. The gap between
 * the thresholds is the hysteresis band (no change inside it), and a
 * cooldown after every step prevents oscillation. This changes render
 * scale only: simulation/physics run on their own fixed timestep and are
 * never sped up, slowed down, or re-stepped by this controller.
 *
 * update(frameMs, nowMs) -> { pixelRatio, changed, direction, fpsEma }
 * nowMs is optional; when omitted an internal clock advances by frameMs,
 * which keeps the controller deterministic under test. */
function createAdaptiveResolution(options) {
  var o = opts(options);
  var mode = getQualityMode(o.mode || o.quality || 'balanced');
  var minRatio = num(o.minPixelRatio, mode.pixelRatioMin);
  var maxRatio = num(o.maxPixelRatio, mode.pixelRatioCap);
  if (maxRatio < minRatio) { var t = minRatio; minRatio = maxRatio; maxRatio = t; }
  var targetFps = num(o.targetFps, 60);
  /* Defaults: step down below ~83% of target (50 fps at a 60 target),
   * step up only above ~97% (58 fps) — the band between is hysteresis,
   * and the up bar sits under the vsync cap so recovery is reachable. */
  var lowFps = num(o.lowFps, targetFps * 0.83);
  var highFps = num(o.highFps, targetFps * 0.97);
  if (highFps <= lowFps) highFps = lowFps + 1;
  var cooldownMs = num(o.cooldownMs, 2000);
  var sustainMs = num(o.sustainMs, 500);
  var stepDownFactor = num(o.stepDownFactor, 0.85);
  var stepUpFactor = num(o.stepUpFactor, 1.08);
  var emaTauMs = num(o.emaTauMs, 500);

  var pixelRatio = clamp(num(o.initialPixelRatio, maxRatio), minRatio, maxRatio);
  var fpsEma = null;
  var clockMs = 0;
  var lastChangeMs = -Infinity;
  var belowSinceMs = null;
  var aboveSinceMs = null;

  function update(frameMs, nowMs) {
    var dt = num(frameMs, NaN);
    if (!(dt > 0)) {
      return { pixelRatio: pixelRatio, changed: false, direction: 0, fpsEma: fpsEma };
    }
    clockMs = (nowMs === undefined || nowMs === null)
      ? clockMs + dt
      : Math.max(clockMs, num(nowMs, clockMs));
    var fps = Math.min(1000 / dt, 240);
    if (fpsEma === null) fpsEma = fps;
    else {
      var alpha = 1 - Math.exp(-dt / Math.max(emaTauMs, 1));
      fpsEma += alpha * (fps - fpsEma);
    }

    if (fpsEma < lowFps) { if (belowSinceMs === null) belowSinceMs = clockMs; }
    else belowSinceMs = null;
    if (fpsEma > highFps) { if (aboveSinceMs === null) aboveSinceMs = clockMs; }
    else aboveSinceMs = null;

    var changed = false, direction = 0;
    var cooledDown = (clockMs - lastChangeMs) >= cooldownMs;
    if (cooledDown && belowSinceMs !== null &&
        (clockMs - belowSinceMs) >= sustainMs && pixelRatio > minRatio) {
      pixelRatio = Math.max(minRatio, pixelRatio * stepDownFactor);
      changed = true; direction = -1;
    } else if (cooledDown && aboveSinceMs !== null &&
        (clockMs - aboveSinceMs) >= sustainMs && pixelRatio < maxRatio) {
      pixelRatio = Math.min(maxRatio, pixelRatio * stepUpFactor);
      changed = true; direction = 1;
    }
    if (changed) {
      lastChangeMs = clockMs;
      belowSinceMs = null;
      aboveSinceMs = null;
    }
    return { pixelRatio: pixelRatio, changed: changed, direction: direction, fpsEma: fpsEma };
  }

  return {
    update: update,
    getPixelRatio: function () { return pixelRatio; },
    getFpsEma: function () { return fpsEma; },
    getBounds: function () { return { min: minRatio, max: maxRatio }; },
    getMode: function () { return mode; },
    /* Re-bound to a new quality mode, clamping the current ratio in. */
    setMode: function (nextMode) {
      mode = getQualityMode(nextMode);
      minRatio = mode.pixelRatioMin;
      maxRatio = mode.pixelRatioCap;
      pixelRatio = clamp(pixelRatio, minRatio, maxRatio);
      return pixelRatio;
    },
    reset: function (ratio) {
      pixelRatio = clamp(num(ratio, maxRatio), minRatio, maxRatio);
      fpsEma = null; belowSinceMs = null; aboveSinceMs = null;
      lastChangeMs = -Infinity;
      return pixelRatio;
    }
  };
}

/* ======================================================================
 * Context-loss recovery
 * ======================================================================
 * attachContextLossRecovery(canvas, onRestore, options) -> detach()
 * Also reachable as UniverseGfx.contextLoss.attach.
 *
 * WebGL: listens for webglcontextlost / webglcontextrestored. The lost
 * handler calls preventDefault() — without it the browser will not fire
 * the restored event. onRestore({ type:'webgl', canvas, event }) is the
 * caller's cue to rebuild GPU resources (programs, buffers, textures);
 * this helper deliberately does not guess what those are.
 *
 * WebGPU: pass options.device (a GPUDevice) or options.deviceLostPromise.
 * device.lost resolves once; when it resolves for a reason other than an
 * intentional 'destroyed', onRestore({ type:'webgpu', device, info })
 * fires and the caller creates a fresh device and re-attaches. A detach()
 * before resolution suppresses the callback.
 *
 * onRestore may also be given as options.onRestore; options.onLost is an
 * optional early-warning callback for both paths. */
function attachContextLossRecovery(canvas, onRestore, options) {
  var o = opts(options);
  if (onRestore && typeof onRestore === 'object') { o = onRestore; onRestore = o.onRestore; }
  var restore = (typeof onRestore === 'function') ? onRestore : function () {};
  var lost = (typeof o.onLost === 'function') ? o.onLost : function () {};
  var detached = false;

  function onContextLost(event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    lost({ type: 'webgl', canvas: canvas, event: event });
  }
  function onContextRestored(event) {
    if (!detached) restore({ type: 'webgl', canvas: canvas, event: event });
  }

  var canListen = canvas && typeof canvas.addEventListener === 'function' &&
    typeof canvas.removeEventListener === 'function';
  if (canListen) {
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
  }

  var device = o.device || null;
  var lostPromise = o.deviceLostPromise ||
    (device && device.lost && typeof device.lost.then === 'function' ? device.lost : null);
  if (lostPromise) {
    lostPromise.then(function (info) {
      if (detached) return;
      if (info && info.reason === 'destroyed') return; // intentional teardown
      lost({ type: 'webgpu', device: device, info: info });
      restore({ type: 'webgpu', device: device, info: info });
    }, function () { /* a rejected lost promise carries nothing to restore */ });
  }

  return function detach() {
    detached = true;
    if (canListen) {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    }
  };
}

/* ======================================================================
 * Atmosphere: Rayleigh + Mie single scattering + fitted multiple scatter
 * ======================================================================
 * atmosphereColor(sunElevationDeg, viewZenithDeg, altitudeM, options)
 *   sunElevationDeg: sun angle above the horizon (negative = below).
 *   viewZenithDeg:   view direction from straight up (0 zenith, 90 horizon).
 *   altitudeM:       observer altitude; thins the column above.
 *   options: { turbidity (default 2), viewAzimuthFromSunDeg (default 0,
 *              i.e. looking toward the sun's azimuth) }
 * Returns display-ready [r,g,b] in 0..1.
 *
 * Model: per-channel Rayleigh optical depth (beta_R * 8 km scale height,
 * beta_R = [5.8, 13.5, 33.1]e-6 /m for R/G/B) and a near-grey Mie depth
 * scaled by turbidity. Sunlight is extinguished along its Kasten-Young
 * airmass path — that wavelength-selective extinction is what makes
 * twilight red: at the horizon the blue channel's optical depth over the
 * long path is ~11 (nothing survives) while red's is ~2.6 (a few percent
 * does), so reddening emerges from the physics, it is not painted on.
 * In-scattering along the view path uses the Rayleigh phase function and
 * a Henyey-Greenstein Mie phase (g = 0.76, forward-peaked: the bright
 * glow around the sun).
 *
 * Multiple scattering is the Bruneton-style fitted term: Bruneton &
 * Neyret (2008) precompute multiple scattering into a LUT; here that
 * contribution is approximated analytically as a Rayleigh-weighted term
 * whose sunlight arrives over a shortened effective path
 * (airmass^0.5 instead of airmass — photons that scattered once aloft
 * reach the view path without crossing the full slant column). It is a
 * fit, not a LUT lookup, and it is what keeps the twilight sky from
 * going black the moment the direct beam is extinguished. */
var ATMOSPHERE = {
  tauRayleigh: [0.0464, 0.108, 0.2648],   // beta_R * 8000 m, R/G/B
  tauMieBase: [0.025, 0.030, 0.035],      // at turbidity 2, near-grey
  rayleighScaleHeightM: 8000,
  mieScaleHeightM: 1200,
  mieG: 0.76,
  sunIntensity: 1.4,                      // calibrated display scale
  multipleScatterStrength: 0.35,
  airglowFloor: [0.0015, 0.0025, 0.004]   // night floor, blue-ish
};

/* Kasten & Young (1989) relative optical airmass for a zenith angle in
 * degrees; capped so below-horizon geometry stays finite. */
function airmass(zenithDeg) {
  var z = clamp(num(zenithDeg, 0), 0, 96);
  if (z >= 93.885) return 40;   // at/below horizon: capped slant path
  var denom = Math.cos(z * D2R) + 0.15 * Math.pow(93.885 - z, -1.253);
  return clamp(1 / Math.max(denom, 0.02), 1, 40);
}
function rayleighPhase(cosTheta) { return 0.75 * (1 + cosTheta * cosTheta); }
function miePhaseHG(cosTheta, g) {
  var gg = g * g;
  var denom = Math.pow(Math.max(1 + gg - 2 * g * cosTheta, 1e-4), 1.5);
  /* Capped: the uncapped forward peak would blow out the sun disk area
   * at display scale; the cap is a tone-mapping choice, noted here. */
  return Math.min((1 - gg) / denom, 24);
}

function atmosphereColorDetailed(sunElevationDeg, viewZenithDeg, altitudeM, options) {
  var o = opts(options);
  var sunElev = num(sunElevationDeg, 45);
  var viewZen = clamp(num(viewZenithDeg, 0), 0, 95);
  var alt = Math.max(num(altitudeM, 0), 0);
  var turbidity = Math.max(num(o.turbidity, 2), 0.1);
  var azimuth = num(o.viewAzimuthFromSunDeg, 0) * D2R;

  var rayleighColumn = Math.exp(-alt / ATMOSPHERE.rayleighScaleHeightM);
  var mieColumn = Math.exp(-alt / ATMOSPHERE.mieScaleHeightM);
  var sunAirmass = airmass(90 - sunElev);
  var viewAirmass = airmass(viewZen);
  /* Earth shadow: below the horizon the directly lit column shrinks;
   * this factor is the analytic stand-in for the shadow height rising
   * through the scattering layer during twilight. */
  var shadow = sunElev >= 0 ? 1 : Math.exp(sunElev / 5);

  var muView = Math.cos(viewZen * D2R);
  var muSun = Math.sin(sunElev * D2R);
  var cosTheta = clamp(
    muView * muSun +
    Math.sqrt(Math.max(1 - muView * muView, 0)) *
    Math.sqrt(Math.max(1 - muSun * muSun, 0)) * Math.cos(azimuth),
    -1, 1);
  var phaseR = rayleighPhase(cosTheta);
  var phaseM = miePhaseHG(cosTheta, ATMOSPHERE.mieG);

  var rgb = [0, 0, 0], single = [0, 0, 0], multiple = [0, 0, 0];
  var transmittance = [0, 0, 0];
  for (var c = 0; c < 3; c++) {
    var tauR = ATMOSPHERE.tauRayleigh[c] * rayleighColumn;
    var tauM = ATMOSPHERE.tauMieBase[c] * (turbidity / 2) * mieColumn;
    var tau = tauR + tauM;
    var tSun = Math.exp(-tau * sunAirmass);
    transmittance[c] = tSun;
    var inscatter = 1 - Math.exp(-tau * viewAirmass);
    var weightedPhase = tau > 0 ? (tauR * phaseR + tauM * phaseM) / tau : phaseR;
    single[c] = ATMOSPHERE.sunIntensity * shadow * tSun * inscatter * weightedPhase;
    /* Bruneton-style fitted multiple-scattering term (see header). */
    var tSunMs = Math.exp(-tau * Math.sqrt(sunAirmass));
    var rayleighShare = tau > 0 ? tauR / tau : 1;
    multiple[c] = ATMOSPHERE.sunIntensity * ATMOSPHERE.multipleScatterStrength *
      shadow * tSunMs * rayleighShare * inscatter;
    /* Soft shoulder instead of a hard clamp: the horizon sun glow is
     * HDR-bright and must roll off, not clip to flat white. Near zero
     * this is ~identity, so night/twilight values are untouched. */
    var total = single[c] + multiple[c] + ATMOSPHERE.airglowFloor[c];
    rgb[c] = clamp01(1 - Math.exp(-Math.max(total, 0)));
  }
  return {
    rgb: rgb, singleScatter: single, multipleScatter: multiple,
    sunTransmittance: transmittance, cosTheta: cosTheta,
    sunAirmass: sunAirmass, viewAirmass: viewAirmass
  };
}
function atmosphereColor(sunElevationDeg, viewZenithDeg, altitudeM, options) {
  return atmosphereColorDetailed(sunElevationDeg, viewZenithDeg, altitudeM, options).rgb;
}

/* Sky-dome fragment shader implementing the same model as
 * atmosphereColor() (same constants, same fitted multiple-scatter term).
 * Varyings/uniforms the caller supplies:
 *   varying vec3 vWorldDirection;   (unnormalised view direction)
 *   uniform vec3 uSunDirection;     (normalised, pointing toward the sun)
 *   uniform float uCameraAltitude;  (metres)
 *   uniform float uTurbidity;
 * Output is display-ready colour; run it before or after tonemapping
 * consistently with the rest of the scene (it is already in 0..1). */
var ATMOSPHERE_GLSL = [
  'uniform vec3 uSunDirection;',
  'uniform float uCameraAltitude;',
  'uniform float uTurbidity;',
  'varying vec3 vWorldDirection;',
  '',
  'float gfxAirmass(float mu) {',
  '  float zenithDeg = degrees(acos(clamp(mu, -1.0, 1.0)));',
  '  zenithDeg = clamp(zenithDeg, 0.0, 96.0);',
  '  float denom = cos(radians(zenithDeg))',
  '    + 0.15 * pow(93.885 - zenithDeg, -1.253);',
  '  return clamp(1.0 / max(denom, 0.02), 1.0, 40.0);',
  '}',
  'float gfxRayleighPhase(float cosTheta) {',
  '  return 0.75 * (1.0 + cosTheta * cosTheta);',
  '}',
  'float gfxMiePhase(float cosTheta) {',
  '  float g = 0.76;',
  '  float denom = pow(max(1.0 + g * g - 2.0 * g * cosTheta, 0.0001), 1.5);',
  '  return min((1.0 - g * g) / denom, 24.0);',
  '}',
  'vec3 gfxAtmosphereColor(vec3 viewDir, vec3 sunDir, float altitudeM) {',
  '  vec3 tauR = vec3(0.0464, 0.108, 0.2648) * exp(-altitudeM / 8000.0);',
  '  vec3 tauM = vec3(0.025, 0.030, 0.035) * (uTurbidity / 2.0)',
  '    * exp(-altitudeM / 1200.0);',
  '  vec3 tau = tauR + tauM;',
  '  float sunElevDeg = degrees(asin(clamp(sunDir.y, -1.0, 1.0)));',
  '  float shadow = sunElevDeg >= 0.0 ? 1.0 : exp(sunElevDeg / 5.0);',
  '  float sunAirmass = gfxAirmass(sunDir.y);',
  '  float viewAirmass = gfxAirmass(viewDir.y);',
  '  float cosTheta = clamp(dot(viewDir, sunDir), -1.0, 1.0);',
  '  vec3 tSun = exp(-tau * sunAirmass);',
  '  vec3 inscatter = 1.0 - exp(-tau * viewAirmass);',
  '  vec3 weightedPhase = (tauR * gfxRayleighPhase(cosTheta)',
  '    + tauM * gfxMiePhase(cosTheta)) / max(tau, vec3(0.0001));',
  '  vec3 singleScatter = 1.4 * shadow * tSun * inscatter * weightedPhase;',
  '  // Bruneton-style fitted multiple-scattering term (analytic fit,',
  '  // shortened effective sun path; mirrors universe-gfx.js).',
  '  vec3 tSunMs = exp(-tau * sqrt(sunAirmass));',
  '  vec3 multipleScatter = 1.4 * 0.35 * shadow * tSunMs',
  '    * (tauR / max(tau, vec3(0.0001))) * inscatter;',
  '  vec3 total = singleScatter + multipleScatter',
  '    + vec3(0.0015, 0.0025, 0.004);',
  '  return clamp(1.0 - exp(-max(total, vec3(0.0))), 0.0, 1.0);',
  '}',
  'void main() {',
  '  vec3 viewDir = normalize(vWorldDirection);',
  '  vec3 sunDir = normalize(uSunDirection);',
  '  gl_FragColor = vec4(gfxAtmosphereColor(viewDir, sunDir, uCameraAltitude), 1.0);',
  '}'
].join('\n');

/* ======================================================================
 * Volumetric clouds: JS density estimator + GLSL ray march
 * ======================================================================
 * cloudDensityAt(pos, params) -> 0..1
 *   pos: [x, y, z] in metres (y = altitude).
 *   params: { coverage 0..1 (default 0.5), densityScale (default 1),
 *             baseAltitude (default 1200 m), topAltitude (default 4200 m),
 *             frequency (default 1/2500 per metre), seed (default 1337),
 *             octaves (default 5) }
 * Deterministic value-noise fbm: same pos + params, same density, on
 * every machine (integer hash, no Math.random, no textures). The GLSL
 * march below uses the same construction; its hash differs in detail, so
 * JS and GPU densities agree statistically, not bit-for-bit. */
function hash3(ix, iy, iz, seed) {
  var h = (seed | 0) ^ Math.imul(ix | 0, 0x8da6b343) ^
    Math.imul(iy | 0, 0xd8163841) ^ Math.imul(iz | 0, 0xcb1ab31f);
  h = Math.imul(h ^ (h >>> 13), 0x165667b1);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function valueNoise3D(x, y, z, seed) {
  var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  var fx = x - ix, fy = y - iy, fz = z - iz;
  var ux = fx * fx * (3 - 2 * fx);
  var uy = fy * fy * (3 - 2 * fy);
  var uz = fz * fz * (3 - 2 * fz);
  var s = seed | 0;
  var c000 = hash3(ix, iy, iz, s),     c100 = hash3(ix + 1, iy, iz, s);
  var c010 = hash3(ix, iy + 1, iz, s), c110 = hash3(ix + 1, iy + 1, iz, s);
  var c001 = hash3(ix, iy, iz + 1, s),     c101 = hash3(ix + 1, iy, iz + 1, s);
  var c011 = hash3(ix, iy + 1, iz + 1, s), c111 = hash3(ix + 1, iy + 1, iz + 1, s);
  return lerp(
    lerp(lerp(c000, c100, ux), lerp(c010, c110, ux), uy),
    lerp(lerp(c001, c101, ux), lerp(c011, c111, ux), uy), uz);
}
function fbm3D(x, y, z, octaves, seed) {
  var sum = 0, amp = 0.5, norm = 0, fx = x, fy = y, fz = z;
  var n = clamp(Math.round(num(octaves, 5)), 1, 8);
  for (var i = 0; i < n; i++) {
    sum += amp * valueNoise3D(fx, fy, fz, (seed | 0) + i * 101);
    norm += amp;
    fx *= 2.02; fy *= 2.02; fz *= 2.02;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0;
}
function cloudDensityAt(pos, params) {
  var p = opts(params);
  var x = num(pos && pos[0], 0), y = num(pos && pos[1], 0), z = num(pos && pos[2], 0);
  var base = num(p.baseAltitude, 1200);
  var top = num(p.topAltitude, 4200);
  if (!(top > base)) top = base + 1;
  var h = (y - base) / (top - base);
  if (h <= 0 || h >= 1) return 0;
  /* Height profile: flat-ish bases, billowing middle, soft tops. */
  var profile = smoothstep(0, 0.18, h) * (1 - smoothstep(0.65, 1, h));
  var coverage = clamp01(num(p.coverage, 0.5));
  var frequency = Math.max(num(p.frequency, 1 / 2500), 1e-7);
  /* Vertical squash: cloud features are wider than they are tall. */
  var noise = fbm3D(x * frequency, y * frequency * 0.55, z * frequency,
    p.octaves, num(p.seed, 1337));
  if (coverage <= 0) return 0;
  /* fbm value noise concentrates near 0.5, so the threshold sweeps a
   * narrower band than 1-coverage would: coverage 0.5 puts roughly half
   * the sky over threshold, coverage 1 nearly all of it. */
  var threshold = 0.68 - coverage * 0.42;
  var shaped = smoothstep(threshold, threshold + 0.28, noise);
  return clamp01(shaped * profile * Math.max(num(p.densityScale, 1), 0));
}

/* Volumetric cloud ray-march fragment shader. The caller supplies:
 *   varying vec3 vWorldDirection;
 *   uniform vec3 uCameraPosition;  (metres, same space as the slab)
 *   uniform vec3 uSunDirection;    (normalised, toward the sun)
 *   uniform vec3 uSunColor;        (linear-ish sun colour/intensity)
 *   uniform vec3 uAmbientColor;    (sky ambient for shadowed cloud)
 *   uniform float uCloudBase, uCloudTop;   (metres)
 *   uniform float uCoverage, uDensityScale, uTime;
 *   uniform int uSteps;            (quality table cloudSteps)
 *   uniform int uLightSteps;       (quality table cloudLightSteps)
 * Self-shadowing is a short light march toward the sun with Beer-Lambert
 * extinction; phase is Henyey-Greenstein (g = 0.55). Output is
 * premultiplied-ish colour + accumulated alpha for compositing over sky. */
var CLOUD_GLSL = [
  'uniform vec3 uCameraPosition;',
  'uniform vec3 uSunDirection;',
  'uniform vec3 uSunColor;',
  'uniform vec3 uAmbientColor;',
  'uniform float uCloudBase;',
  'uniform float uCloudTop;',
  'uniform float uCoverage;',
  'uniform float uDensityScale;',
  'uniform float uTime;',
  'uniform int uSteps;',
  'uniform int uLightSteps;',
  'varying vec3 vWorldDirection;',
  '',
  'float gfxHash(vec3 p) {',
  '  p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13));',
  '  p *= 17.0;',
  '  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));',
  '}',
  'float gfxValueNoise(vec3 p) {',
  '  vec3 i = floor(p);',
  '  vec3 f = fract(p);',
  '  vec3 u = f * f * (3.0 - 2.0 * f);',
  '  return mix(',
  '    mix(mix(gfxHash(i), gfxHash(i + vec3(1, 0, 0)), u.x),',
  '        mix(gfxHash(i + vec3(0, 1, 0)), gfxHash(i + vec3(1, 1, 0)), u.x), u.y),',
  '    mix(mix(gfxHash(i + vec3(0, 0, 1)), gfxHash(i + vec3(1, 0, 1)), u.x),',
  '        mix(gfxHash(i + vec3(0, 1, 1)), gfxHash(i + vec3(1, 1, 1)), u.x), u.y),',
  '    u.z);',
  '}',
  'float gfxFbm(vec3 p) {',
  '  float sum = 0.0;',
  '  float amp = 0.5;',
  '  float norm = 0.0;',
  '  for (int i = 0; i < 5; i++) {',
  '    sum += amp * gfxValueNoise(p);',
  '    norm += amp;',
  '    p *= 2.02;',
  '    amp *= 0.5;',
  '  }',
  '  return sum / norm;',
  '}',
  'float gfxCloudDensity(vec3 pos) {',
  '  float h = (pos.y - uCloudBase) / max(uCloudTop - uCloudBase, 1.0);',
  '  if (h <= 0.0 || h >= 1.0) return 0.0;',
  '  float profile = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.65, 1.0, h));',
  '  vec3 wind = vec3(uTime * 6.0, 0.0, uTime * 2.0);',
  '  vec3 q = (pos + wind) * (1.0 / 2500.0);',
  '  q.y *= 0.55;',
  '  float noise = gfxFbm(q);',
  '  if (uCoverage <= 0.0) return 0.0;',
  '  float threshold = 0.68 - uCoverage * 0.42;',
  '  float shaped = smoothstep(threshold, threshold + 0.28, noise);',
  '  return clamp(shaped * profile * uDensityScale, 0.0, 1.0);',
  '}',
  'float gfxLightMarch(vec3 pos) {',
  '  // Short march toward the sun: Beer-Lambert self-shadow approximation.',
  '  float stepLen = (uCloudTop - uCloudBase) / float(max(uLightSteps, 1));',
  '  float opticalDepth = 0.0;',
  '  vec3 p = pos;',
  '  for (int i = 0; i < 16; i++) {',
  '    if (i >= uLightSteps) break;',
  '    p += uSunDirection * stepLen;',
  '    opticalDepth += gfxCloudDensity(p) * stepLen * 0.004;',
  '  }',
  '  return exp(-opticalDepth);',
  '}',
  'void main() {',
  '  vec3 rayDir = normalize(vWorldDirection);',
  '  vec3 rayOrigin = uCameraPosition;',
  '  float t0 = 0.0;',
  '  float t1 = 60000.0;',
  '  if (abs(rayDir.y) > 0.0001) {',
  '    float ta = (uCloudBase - rayOrigin.y) / rayDir.y;',
  '    float tb = (uCloudTop - rayOrigin.y) / rayDir.y;',
  '    t0 = max(min(ta, tb), 0.0);',
  '    t1 = max(ta, tb);',
  '  }',
  '  vec4 accum = vec4(0.0);',
  '  if (t1 > t0 && uSteps > 0) {',
  '    float stepLen = (t1 - t0) / float(uSteps);',
  '    float cosTheta = clamp(dot(rayDir, uSunDirection), -1.0, 1.0);',
  '    float g = 0.55;',
  '    float phase = (1.0 - g * g)',
  '      / pow(max(1.0 + g * g - 2.0 * g * cosTheta, 0.0001), 1.5);',
  '    for (int i = 0; i < 192; i++) {',
  '      if (i >= uSteps) break;',
  '      vec3 pos = rayOrigin + rayDir * (t0 + (float(i) + 0.5) * stepLen);',
  '      float density = gfxCloudDensity(pos);',
  '      if (density > 0.001) {',
  '        float light = gfxLightMarch(pos);',
  '        vec3 lit = uAmbientColor + uSunColor * light * phase;',
  '        float alpha = 1.0 - exp(-density * stepLen * 0.004);',
  '        accum.rgb += (1.0 - accum.a) * alpha * lit;',
  '        accum.a += (1.0 - accum.a) * alpha;',
  '        if (accum.a > 0.99) break;',
  '      }',
  '    }',
  '  }',
  '  gl_FragColor = accum;',
  '}'
].join('\n');

/* ======================================================================
 * HDR tonemapping: ACES fit + exposure adaptation
 * ======================================================================
 * acesTonemap(x) is Stephen Hill / Krzysztof Narkowicz's fitted ACES
 * approximation: monotonic, 0 -> 0, highlights roll off toward 1.
 * Accepts a scalar or an [r,g,b] array and returns the same shape.
 * Negative input clamps to 0 (HDR buffers should not go negative, but a
 * stray one must not produce NaN colour). */
function acesScalar(x) {
  var v = Math.max(num(x, 0), 0);
  return clamp01((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14));
}
function acesTonemap(x) {
  if (Array.isArray(x)) return [acesScalar(x[0]), acesScalar(x[1]), acesScalar(x[2])];
  return acesScalar(x);
}

/* Stateless exposure step: given the current exposure and the frame's
 * average scene luminance, move toward key/luminance at an exponential
 * rate (per second), so adaptation speed is frame-rate independent.
 * options: { keyValue 0.18, minExposure 0.05, maxExposure 16,
 *            adaptationRate 1.5 /s, brightRate, darkRate }
 * brightRate/darkRate optionally split the rate: eyes adapt to bright
 * faster than to dark, so brightRate > darkRate reads naturally. */
function adaptExposure(currentExposure, averageLuminance, dtSeconds, options) {
  var o = opts(options);
  var minE = num(o.minExposure, 0.05);
  var maxE = num(o.maxExposure, 16);
  var key = num(o.keyValue, 0.18);
  var lum = Math.max(num(averageLuminance, key), 1e-6);
  var target = clamp(key / lum, minE, maxE);
  var current = clamp(num(currentExposure, 1), minE, maxE);
  var rate = target < current
    ? num(o.brightRate, num(o.adaptationRate, 1.5))
    : num(o.darkRate, num(o.adaptationRate, 1.5));
  var dt = Math.max(num(dtSeconds, 0), 0);
  var alpha = 1 - Math.exp(-Math.max(rate, 0) * dt);
  return clamp(current + (target - current) * alpha, minE, maxE);
}
/* Stateful wrapper: createExposureAdapter(options) ->
 * { update(avgLuminance, dtSeconds) -> exposure, getExposure(), reset() } */
function createExposureAdapter(options) {
  var o = opts(options);
  var exposure = clamp(num(o.initialExposure, 1),
    num(o.minExposure, 0.05), num(o.maxExposure, 16));
  return {
    update: function (averageLuminance, dtSeconds) {
      exposure = adaptExposure(exposure, averageLuminance, dtSeconds, o);
      return exposure;
    },
    getExposure: function () { return exposure; },
    reset: function (value) {
      exposure = clamp(num(value, num(o.initialExposure, 1)),
        num(o.minExposure, 0.05), num(o.maxExposure, 16));
      return exposure;
    }
  };
}

/* GLSL chunk (no main): declare uExposure once in the including shader
 * via this chunk, then colour = gfxTonemap(hdrColour). */
var TONEMAP_GLSL = [
  'uniform float uExposure;',
  'vec3 gfxAcesTonemap(vec3 x) {',
  '  x = max(x, vec3(0.0));',
  '  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14),',
  '    0.0, 1.0);',
  '}',
  'vec3 gfxTonemap(vec3 hdrColor) {',
  '  return gfxAcesTonemap(hdrColor * uExposure);',
  '}'
].join('\n');

/* ======================================================================
 * Ocean: Gerstner waves + Fresnel sun glint
 * ======================================================================
 * A Gerstner wave displaces vertices horizontally as well as vertically,
 * which sharpens crests the way real swell does. Phase speed follows
 * deep-water dispersion c = sqrt(g/k) unless a wave overrides speed.
 * Wave spec: { direction [x,z], amplitude (m), wavelength (m),
 *              steepness 0..1 (default 0.5), speed (m/s, optional),
 *              phase (radians, optional) } */
var DEFAULT_WAVES = [
  { direction: [1, 0.3], amplitude: 0.32, wavelength: 62, steepness: 0.55 },
  { direction: [0.7, -1], amplitude: 0.18, wavelength: 31, steepness: 0.5 },
  { direction: [-0.4, 1], amplitude: 0.09, wavelength: 17, steepness: 0.45 },
  { direction: [1, -0.6], amplitude: 0.045, wavelength: 9, steepness: 0.4 }
];
function gerstnerSample(x, z, timeSeconds, waves) {
  var list = (Array.isArray(waves) && waves.length) ? waves : DEFAULT_WAVES;
  var t = num(timeSeconds, 0);
  var px = num(x, 0), pz = num(z, 0);
  var dx = 0, dy = 0, dz = 0;
  var nx = 0, nz = 0, ny = 1;
  for (var i = 0; i < list.length; i++) {
    var w = opts(list[i]);
    var dirX = num(w.direction && w.direction[0], 1);
    var dirZ = num(w.direction && w.direction[1], 0);
    var dirLen = Math.hypot(dirX, dirZ) || 1;
    dirX /= dirLen; dirZ /= dirLen;
    var amplitude = Math.max(num(w.amplitude, 0), 0);
    var wavelength = Math.max(num(w.wavelength, 10), 0.01);
    var k = 2 * Math.PI / wavelength;
    var speed = num(w.speed, Math.sqrt(9.81 / k));
    var steepness = clamp01(num(w.steepness, 0.5));
    /* Q shared across the set so crests sharpen without looping over. */
    var q = (k * amplitude > 0) ? steepness / (k * amplitude * list.length) : 0;
    var f = k * (dirX * px + dirZ * pz - speed * t) + num(w.phase, 0);
    var sinF = Math.sin(f), cosF = Math.cos(f);
    dx += q * amplitude * dirX * cosF;
    dz += q * amplitude * dirZ * cosF;
    dy += amplitude * sinF;
    var wa = k * amplitude;
    nx -= dirX * wa * cosF;
    nz -= dirZ * wa * cosF;
    ny -= q * wa * sinF;
  }
  var nLen = Math.hypot(nx, ny, nz) || 1;
  return {
    height: dy,
    displacement: [dx, dy, dz],
    normal: [nx / nLen, ny / nLen, nz / nLen]
  };
}
function gerstnerHeight(x, z, timeSeconds, waves) {
  return gerstnerSample(x, z, timeSeconds, waves).height;
}
function gerstnerNormal(x, z, timeSeconds, waves) {
  return gerstnerSample(x, z, timeSeconds, waves).normal;
}

/* Schlick Fresnel. F0 for water at normal incidence is ~0.02: looking
 * straight down you see into the water; at grazing angles it mirrors. */
function fresnelSchlick(cosTheta, f0) {
  var base = clamp01(num(f0, 0.02));
  var m = 1 - clamp01(num(cosTheta, 1));
  return base + (1 - base) * Math.pow(m, 5);
}
function reflect3(incident, normal) {
  var d = incident[0] * normal[0] + incident[1] * normal[1] + incident[2] * normal[2];
  return [
    incident[0] - 2 * d * normal[0],
    incident[1] - 2 * d * normal[1],
    incident[2] - 2 * d * normal[2]
  ];
}
function unit3(v, fallback) {
  var x = num(v && v[0], NaN), y = num(v && v[1], NaN), z = num(v && v[2], NaN);
  var len = Math.hypot(x, y, z);
  if (!(len > 0)) return fallback.slice();
  return [x / len, y / len, z / len];
}
/* Sun glint: Fresnel-weighted specular lobe around the mirror direction.
 * normal/viewDir/sunDir are [x,y,z]; viewDir points from surface to
 * camera, sunDir from surface toward the sun. Returns [r,g,b] scaled by
 * options.sunColor (default white) and options.intensity (default 1);
 * options.shininess (default 240) tightens the glitter path. */
function oceanSunGlint(normal, viewDir, sunDir, options) {
  var o = opts(options);
  var n = unit3(normal, [0, 1, 0]);
  var v = unit3(viewDir, [0, 1, 0]);
  var s = unit3(sunDir, [0, 1, 0]);
  var cosView = clamp01(n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
  var fresnel = fresnelSchlick(cosView, o.f0);
  var reflected = reflect3([-s[0], -s[1], -s[2]], n);
  var spec = Math.pow(Math.max(
    reflected[0] * v[0] + reflected[1] * v[1] + reflected[2] * v[2], 0),
    Math.max(num(o.shininess, 240), 1));
  var sunColor = Array.isArray(o.sunColor) ? o.sunColor : [1, 1, 1];
  var scale = fresnel * spec * num(o.intensity, 1);
  return [scale * num(sunColor[0], 1), scale * num(sunColor[1], 1),
    scale * num(sunColor[2], 1)];
}

/* GLSL chunk (no main): one Gerstner wave + Fresnel + glint. The caller
 * sums waves in the vertex shader and passes the normal varying down. */
var OCEAN_GLSL = [
  'uniform float uTime;',
  'uniform vec3 uSunDirection;',
  'vec3 gfxGerstnerWave(vec2 dir, float amplitude, float wavelength,',
  '    float steepness, vec3 pos, inout vec3 normal) {',
  '  float k = 6.2831853 / wavelength;',
  '  float speed = sqrt(9.81 / k);',
  '  vec2 d = normalize(dir);',
  '  float q = steepness / max(k * amplitude * 4.0, 0.0001);',
  '  float f = k * (dot(d, pos.xz) - speed * uTime);',
  '  float sinF = sin(f);',
  '  float cosF = cos(f);',
  '  normal.x -= d.x * k * amplitude * cosF;',
  '  normal.z -= d.y * k * amplitude * cosF;',
  '  normal.y -= q * k * amplitude * sinF;',
  '  return vec3(q * amplitude * d.x * cosF, amplitude * sinF,',
  '    q * amplitude * d.y * cosF);',
  '}',
  'float gfxFresnelSchlick(float cosTheta, float f0) {',
  '  float m = 1.0 - clamp(cosTheta, 0.0, 1.0);',
  '  return f0 + (1.0 - f0) * pow(m, 5.0);',
  '}',
  'vec3 gfxOceanSunGlint(vec3 normal, vec3 viewDir, vec3 sunColor) {',
  '  vec3 n = normalize(normal);',
  '  vec3 v = normalize(viewDir);',
  '  float fresnel = gfxFresnelSchlick(max(dot(n, v), 0.0), 0.02);',
  '  vec3 reflected = reflect(-normalize(uSunDirection), n);',
  '  float spec = pow(max(dot(reflected, v), 0.0), 240.0);',
  '  return sunColor * fresnel * spec;',
  '}'
].join('\n');

/* ======================================================================
 * PBR material presets (spacecraft)
 * ======================================================================
 * roughness/metalness follow the metallic-roughness workflow: metalness
 * is ~1 only for bare metal, ~0 for paint, glass, soot and ablative —
 * a painted airframe is a dielectric surface no matter what is under it. */
var PBR_PRESETS = {
  paintedAluminium: {
    name: 'Painted aluminium',
    color: 0xd8dde2, roughness: 0.38, metalness: 0.05,
    envMapIntensity: 0.9, clearcoat: 0.25, clearcoatRoughness: 0.4,
    /* Paint is a dielectric film over the metal: metalness near 0,
     * mid roughness for satin aerospace paint, slight clearcoat sheen. */
    rationale: 'Dielectric paint film: metalness ~0, satin roughness, light clearcoat.'
  },
  soot: {
    name: 'Soot',
    color: 0x17181a, roughness: 0.95, metalness: 0.0,
    envMapIntensity: 0.25,
    /* Carbon soot from engine exhaust: near-black, almost perfectly
     * diffuse, kills reflections — the darkest thing on the vehicle. */
    rationale: 'Carbon deposit: near-black, roughness ~1, no metalness, weak env response.'
  },
  titaniumGridFin: {
    name: 'Titanium grid fin',
    color: 0x9aa0a6, roughness: 0.45, metalness: 0.9,
    envMapIntensity: 1.1,
    /* Bare titanium: genuinely metallic (metalness ~0.9; the thin oxide
     * film keeps it off a perfect 1), machined-surface roughness, grey
     * with a faint warm cast from the oxide. */
    rationale: 'Bare titanium: metalness 0.9, machined roughness, oxide-grey tint.'
  },
  solarCell: {
    name: 'Solar cell',
    color: 0x10264f, roughness: 0.16, metalness: 0.1,
    envMapIntensity: 1.3, clearcoat: 1.0, clearcoatRoughness: 0.08,
    /* Coverglass over the cell: the visible surface is glass, so low
     * roughness + full clearcoat for the sharp sun reflection, deep
     * blue cell beneath; metalness stays low despite the busbars. */
    rationale: 'Coverglass surface: glossy clearcoat over deep-blue cell, low metalness.'
  },
  heatShield: {
    name: 'Heat shield',
    color: 0x4a3a30, roughness: 0.85, metalness: 0.0,
    envMapIntensity: 0.35,
    /* Ablative (PICA-class) char: rough, dark brown-grey, fully
     * dielectric; roughness drops slightly where it has glazed. */
    rationale: 'Ablative char: rough dielectric, dark brown-grey, weak env response.'
  }
};
/* Build a THREE material from a preset. THREE is passed in by the caller;
 * absent THREE (or absent material classes) returns null, never throws.
 * Uses MeshPhysicalMaterial when the preset wants clearcoat and the class
 * exists, MeshStandardMaterial otherwise. overrides merge last. */
function makePbrMaterial(THREE, presetName, overrides) {
  if (!THREE || typeof THREE.MeshStandardMaterial !== 'function') return null;
  var preset = PBR_PRESETS[presetName];
  if (!preset) return null;
  var params = {
    color: preset.color,
    roughness: preset.roughness,
    metalness: preset.metalness,
    envMapIntensity: preset.envMapIntensity
  };
  var MaterialClass = THREE.MeshStandardMaterial;
  if (preset.clearcoat !== undefined &&
      typeof THREE.MeshPhysicalMaterial === 'function') {
    MaterialClass = THREE.MeshPhysicalMaterial;
    params.clearcoat = preset.clearcoat;
    params.clearcoatRoughness = preset.clearcoatRoughness;
  }
  var o = opts(overrides);
  Object.keys(o).forEach(function (key) { params[key] = o[key]; });
  return new MaterialClass(params);
}

/* ======================================================================
 * Anti-aliasing: FXAA shader + TAA Halton jitter
 * ======================================================================
 * Compact luma-edge FXAA (after Timothy Lottes' FXAA): find the edge
 * direction from the 3x3 luma neighbourhood, blend along it. Caller
 * supplies tDiffuse (rendered frame) and uTexelSize = 1/resolution;
 * varying vUv. Cheaper than TAA and stateless — the Mobile tier's AA. */
var FXAA_GLSL = [
  'uniform sampler2D tDiffuse;',
  'uniform vec2 uTexelSize;',
  'varying vec2 vUv;',
  '',
  'float gfxLuma(vec3 rgb) { return dot(rgb, vec3(0.299, 0.587, 0.114)); }',
  'void main() {',
  '  vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * uTexelSize).rgb;',
  '  vec3 rgbNE = texture2D(tDiffuse, vUv + vec2(1.0, -1.0) * uTexelSize).rgb;',
  '  vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0, 1.0) * uTexelSize).rgb;',
  '  vec3 rgbSE = texture2D(tDiffuse, vUv + vec2(1.0, 1.0) * uTexelSize).rgb;',
  '  vec3 rgbM = texture2D(tDiffuse, vUv).rgb;',
  '  float lumaNW = gfxLuma(rgbNW);',
  '  float lumaNE = gfxLuma(rgbNE);',
  '  float lumaSW = gfxLuma(rgbSW);',
  '  float lumaSE = gfxLuma(rgbSE);',
  '  float lumaM = gfxLuma(rgbM);',
  '  float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));',
  '  float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));',
  '  vec2 dir = vec2(',
  '    -((lumaNW + lumaNE) - (lumaSW + lumaSE)),',
  '    ((lumaNW + lumaSW) - (lumaNE + lumaSE)));',
  '  float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125,',
  '    0.0078125);',
  '  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);',
  '  dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * uTexelSize;',
  '  vec3 rgbA = 0.5 * (',
  '    texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +',
  '    texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);',
  '  vec3 rgbB = rgbA * 0.5 + 0.25 * (',
  '    texture2D(tDiffuse, vUv + dir * -0.5).rgb +',
  '    texture2D(tDiffuse, vUv + dir * 0.5).rgb);',
  '  float lumaB = gfxLuma(rgbB);',
  '  vec3 rgb = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;',
  '  gl_FragColor = vec4(rgb, 1.0);',
  '}'
].join('\n');

/* Halton low-discrepancy sequence: radical inverse of index in base.
 * halton(1,2)=0.5, halton(2,2)=0.25, halton(3,2)=0.75, halton(1,3)=1/3. */
function halton(index, base) {
  var i = Math.floor(num(index, 0));
  var b = Math.max(Math.floor(num(base, 2)), 2);
  var f = 1, r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
}
/* TAA sub-pixel jitter for a frame: Halton(2,3) centred on 0, in pixel
 * units, so each frame samples a different point inside the pixel and
 * the temporal resolve averages them. Frame index starts at 1. */
function taaJitter(frameIndex) {
  var i = Math.max(Math.floor(num(frameIndex, 1)), 1);
  return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
}
function taaJitterSequence(count) {
  var n = clamp(Math.floor(num(count, 8)), 0, 1024);
  var out = [];
  for (var i = 1; i <= n; i++) out.push(taaJitter(i));
  return out;
}

/* ======================================================================
 * Progressive loading queue
 * ======================================================================
 * createAssetLoader({ concurrency, fetch, onProgress, autoStart })
 *   add(task) -> Promise<result>
 *     task: { id, url, priority } or a bare url string. Higher priority
 *     loads first; equal priority is FIFO. id defaults to the url.
 *   start()            begin pumping (only needed with autoStart:false)
 *   cancel(id)         cancel one queued/active asset
 *   cancelAll()        cancel everything queued or active
 *   drain()            Promise<summary> resolving when the queue empties;
 *                      summary = { completed, failed, cancelled, results }
 *   stats()            { total, completed, failed, cancelled, active, queued }
 *
 * fetch is injectable: fetch(url, task, signal) -> Promise<result>. The
 * default is the platform fetch; tests inject a fake. Cancellation of an
 * active asset aborts its AbortSignal and rejects its promise with an
 * AbortError even if the underlying fetch later resolves. A failed asset
 * rejects its own promise but never stalls the queue, and drain()
 * resolves with the failure counted rather than rejecting. Progress
 * callbacks receive { completed, failed, cancelled, total, active,
 * queued, fraction, id, status } after every state change. */
function abortError(id) {
  var err = new Error('Asset load cancelled: ' + id);
  err.name = 'AbortError';
  err.code = 'cancelled';
  return err;
}
function createAssetLoader(options) {
  var o = opts(options);
  var concurrency = clamp(Math.floor(num(o.concurrency, 4)), 1, 64);
  var fetchFn = (typeof o.fetch === 'function') ? o.fetch
    : (typeof root !== 'undefined' && typeof root.fetch === 'function'
        ? function (url, task, signal) { return root.fetch(url, { signal: signal }); }
        : null);
  var onProgress = (typeof o.onProgress === 'function') ? o.onProgress : null;
  var autoStart = o.autoStart !== false;

  var queue = [];                 // entries waiting, kept priority-sorted
  var entries = {};               // id -> entry
  var sequence = 0;
  var active = 0;
  var started = autoStart;
  var counts = { total: 0, completed: 0, failed: 0, cancelled: 0 };
  var results = {};
  var drainWaiters = [];

  function stats() {
    return {
      total: counts.total, completed: counts.completed,
      failed: counts.failed, cancelled: counts.cancelled,
      active: active, queued: queue.length
    };
  }
  function emitProgress(id, status) {
    if (!onProgress) return;
    var done = counts.completed + counts.failed + counts.cancelled;
    var s = stats();
    s.fraction = counts.total > 0 ? done / counts.total : 1;
    s.id = id;
    s.status = status;
    onProgress(s);
  }
  function checkDrain() {
    if (active === 0 && queue.length === 0 && drainWaiters.length) {
      var summary = {
        completed: counts.completed, failed: counts.failed,
        cancelled: counts.cancelled, results: results
      };
      var waiters = drainWaiters;
      drainWaiters = [];
      waiters.forEach(function (resolve) { resolve(summary); });
    }
  }
  function settle(entry, status, value) {
    if (entry.settled) return;
    entry.settled = true;
    entry.state = status;
    counts[status] += 1;
    if (status === 'completed') results[entry.id] = value;
    if (status === 'completed') entry.resolve(value);
    else entry.reject(value);
    emitProgress(entry.id, status);
  }
  function pump() {
    if (!started) return;
    while (active < concurrency && queue.length > 0) {
      var entry = queue.shift();
      if (entry.settled) continue;
      entry.state = 'active';
      active += 1;
      runEntry(entry);
    }
    checkDrain();
  }
  /* Freeing is idempotent: cancelling an active entry frees its slot at
   * once, and the fetch settling later must not free it a second time. */
  function freeSlot(entry) {
    if (!entry.slotFreed) { entry.slotFreed = true; active -= 1; }
  }
  function runEntry(entry) {
    var controller = (typeof AbortController !== 'undefined')
      ? new AbortController() : null;
    entry.controller = controller;
    var outcome;
    try {
      if (!fetchFn) throw new Error('No fetch available; inject options.fetch');
      outcome = fetchFn(entry.task.url, entry.task,
        controller ? controller.signal : undefined);
    } catch (err) {
      freeSlot(entry);
      settle(entry, 'failed', err);
      pump();
      return;
    }
    Promise.resolve(outcome).then(function (value) {
      freeSlot(entry);
      if (!entry.settled) settle(entry, 'completed', value);
      pump();
    }, function (err) {
      freeSlot(entry);
      if (!entry.settled) {
        settle(entry, entry.cancelRequested ? 'cancelled' : 'failed',
          entry.cancelRequested ? abortError(entry.id) : err);
      }
      pump();
    });
  }

  function add(task) {
    var t = (typeof task === 'string') ? { url: task } : opts(task);
    var id = (t.id !== undefined && t.id !== null) ? String(t.id) : String(t.url);
    var entry = {
      id: id,
      task: { id: id, url: t.url, priority: num(t.priority, 0) },
      priority: num(t.priority, 0),
      sequence: sequence++,
      state: 'queued', settled: false, cancelRequested: false, slotFreed: false,
      controller: null, resolve: null, reject: null
    };
    var promise = new Promise(function (resolve, reject) {
      entry.resolve = resolve;
      entry.reject = reject;
    });
    entries[id] = entry;
    counts.total += 1;
    /* Insert keeping priority-desc, FIFO within a priority level. */
    var at = queue.length;
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].priority < entry.priority) { at = i; break; }
    }
    queue.splice(at, 0, entry);
    emitProgress(id, 'queued');
    pump();
    return promise;
  }
  function addAll(tasks) {
    return (Array.isArray(tasks) ? tasks : []).map(add);
  }
  function cancel(id) {
    var entry = entries[String(id)];
    if (!entry || entry.settled) return false;
    entry.cancelRequested = true;
    if (entry.state === 'queued') {
      var idx = queue.indexOf(entry);
      if (idx >= 0) queue.splice(idx, 1);
      settle(entry, 'cancelled', abortError(entry.id));
      pump();
    } else if (entry.state === 'active') {
      if (entry.controller) entry.controller.abort();
      /* Reject and free the slot now; the fetch settling later is
       * ignored via settled/slotFreed, so a hung fetch cannot stall
       * the queue behind a cancelled asset. */
      freeSlot(entry);
      settle(entry, 'cancelled', abortError(entry.id));
      pump();
    }
    return true;
  }
  function cancelAll() {
    Object.keys(entries).forEach(function (id) { cancel(id); });
  }
  function start() {
    started = true;
    pump();
    return drain();
  }
  function drain() {
    return new Promise(function (resolve) {
      drainWaiters.push(resolve);
      checkDrain();
    });
  }

  return {
    add: add, addAll: addAll, start: start, drain: drain,
    cancel: cancel, cancelAll: cancelAll, stats: stats,
    setOnProgress: function (fn) {
      onProgress = (typeof fn === 'function') ? fn : null;
    }
  };
}
/* Convenience: load a list with one call, resolving to the drain summary
 * (per-asset failures are counted in it, not thrown). */
function loadAssets(tasks, options) {
  var loader = createAssetLoader(options);
  loader.addAll(tasks).forEach(function (p) { p.catch(function () {}); });
  return loader.start();
}

/* ---------- exports ---------- */
var UniverseGfx = {
  /* quality (reference only — QUALITY_APPLIED is false; the live
   * presets are app.js SETTINGS + UniverseRuntime) */
  QUALITY_MODES: QUALITY_MODES,
  QUALITY_ORDER: QUALITY_ORDER,
  QUALITY_APPLIED: QUALITY_APPLIED,
  getQualityMode: getQualityMode,
  autoSelectQuality: autoSelectQuality,
  applyQualityToRenderer: applyQualityToRenderer,
  /* adaptive resolution */
  createAdaptiveResolution: createAdaptiveResolution,
  /* context loss */
  attachContextLossRecovery: attachContextLossRecovery,
  contextLoss: { attach: attachContextLossRecovery },
  /* atmosphere */
  ATMOSPHERE: ATMOSPHERE,
  airmass: airmass,
  atmosphereColor: atmosphereColor,
  atmosphereColorDetailed: atmosphereColorDetailed,
  ATMOSPHERE_GLSL: ATMOSPHERE_GLSL,
  /* clouds */
  hash3: hash3,
  valueNoise3D: valueNoise3D,
  fbm3D: fbm3D,
  cloudDensityAt: cloudDensityAt,
  CLOUD_GLSL: CLOUD_GLSL,
  /* tonemapping / exposure */
  acesTonemap: acesTonemap,
  adaptExposure: adaptExposure,
  createExposureAdapter: createExposureAdapter,
  TONEMAP_GLSL: TONEMAP_GLSL,
  /* ocean */
  DEFAULT_WAVES: DEFAULT_WAVES,
  gerstnerSample: gerstnerSample,
  gerstnerHeight: gerstnerHeight,
  gerstnerNormal: gerstnerNormal,
  fresnelSchlick: fresnelSchlick,
  oceanSunGlint: oceanSunGlint,
  OCEAN_GLSL: OCEAN_GLSL,
  /* PBR presets */
  PBR_PRESETS: PBR_PRESETS,
  makePbrMaterial: makePbrMaterial,
  /* anti-aliasing */
  FXAA_GLSL: FXAA_GLSL,
  halton: halton,
  taaJitter: taaJitter,
  taaJitterSequence: taaJitterSequence,
  /* loading */
  createAssetLoader: createAssetLoader,
  loadAssets: loadAssets,
  /* all shader strings in one place */
  shaders: {
    atmosphere: ATMOSPHERE_GLSL,
    cloud: CLOUD_GLSL,
    tonemap: TONEMAP_GLSL,
    ocean: OCEAN_GLSL,
    fxaa: FXAA_GLSL
  }
};

root.UniverseGfx = UniverseGfx;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = UniverseGfx;
}
})(typeof window !== 'undefined' ? window : globalThis);
