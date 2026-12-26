






(function (root) {
'use strict';


function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
function clamp01(x) { return clamp(x, 0, 1); }
function smoothstep(edge0, edge1, x) {
  var t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
function num(v, fallback) {
  var n = (v === undefined || v === null) ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function opts(o) { return (o && typeof o === 'object') ? o : {}; }
function rgbToHex(rgb) {
  var r = Math.round(clamp01(rgb[0]) * 255);
  var g = Math.round(clamp01(rgb[1]) * 255);
  var b = Math.round(clamp01(rgb[2]) * 255);
  return (r << 16) | (g << 8) | b;
}
var D2R = Math.PI / 180, R2D = 180 / Math.PI;
function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vnorm(a) { return Math.hypot(a[0], a[1], a[2]); }
function vunit(a) {
  var n = vnorm(a);
  if (!(n > 0)) return [0, 0, 0];
  return [a[0] / n, a[1] / n, a[2] / n];
}
function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }


var SOLAR_CONSTANT_WM2 = 1361;
var AU_M = 149597870700;
var AU_KM = 149597870.7;
var SPEED_OF_LIGHT_MS = 299792458;
var SUN_RADIUS_M = 695700000;
var EARTH_RADIUS_M = 6371000;
var STANDARD_PRESSURE_PA = 101325;
var STANDARD_TEMP_K = 288.15;









function rayleighCoefficient(wavelengthNm, options) {
  var o = opts(options);
  var lambdaM = Math.max(1, num(wavelengthNm, 550)) * 1e-9;
  var n = 1.000293, N = 2.547e25, F = 1.06;
  var beta = 8 * Math.pow(Math.PI, 3) * Math.pow(n * n - 1, 2) * F /
             (3 * N * Math.pow(lambdaM, 4));
  var densityRatio = 1;
  if (o.pressurePa !== undefined || o.temperatureK !== undefined) {
    densityRatio = (num(o.pressurePa, STANDARD_PRESSURE_PA) / STANDARD_PRESSURE_PA) *
                   (STANDARD_TEMP_K / Math.max(1, num(o.temperatureK, STANDARD_TEMP_K)));
  } else if (o.altitudeM !== undefined) {
    densityRatio = Math.exp(-Math.max(0, num(o.altitudeM, 0)) / 8000);
  }
  return beta * Math.min(densityRatio, 1e6);
}






function mieCoefficient(wavelengthNm, options) {
  var o = opts(options);
  var lambda = Math.max(1, num(wavelengthNm, 550));
  var turbidity = Math.min(1000, Math.max(0, num(o.turbidity, 2)));
  var tau550 = (o.aerosolOpticalDepth550 !== undefined)
    ? Math.min(15, Math.max(0, num(o.aerosolOpticalDepth550, 0.03)))
    : 0.015 * turbidity;
  var alpha = Math.max(-10, Math.min(10, num(o.angstromExponent, 1.3)));
  var beta = (tau550 / 1200) * Math.pow(lambda / 550, -alpha);
  if (o.altitudeM !== undefined) {
    beta *= Math.exp(-Math.max(0, num(o.altitudeM, 0)) / 1200);
  }
  return beta;
}




function scatteringCoefficients(options) {
  var o = opts(options);
  var wavelengths = Array.isArray(o.wavelengthsNm) && o.wavelengthsNm.length
    ? o.wavelengthsNm.slice(0, 64) : [680, 550, 440];
  var altitudeM = Math.max(0, num(o.altitudeM, 0));
  var rayleigh = [], mie = [], tauRayleigh = [], tauMie = [], tauTotal = [];
  wavelengths.forEach(function (lambda) {
    var br = rayleighCoefficient(lambda, o);
    var bm = mieCoefficient(lambda, o);
    rayleigh.push(br); mie.push(bm);


    var tr = br * 8000;
    var tm = bm * 1200;
    tauRayleigh.push(tr); tauMie.push(tm); tauTotal.push(tr + tm);
  });
  return {
    wavelengthsNm: wavelengths.slice(),
    rayleighPerM: rayleigh,
    miePerM: mie,
    tauRayleigh: tauRayleigh,
    tauMie: tauMie,
    tauTotal: tauTotal,
    turbidity: Math.max(0, num(o.turbidity, 2)),
    altitudeM: altitudeM
  };
}



















var OZONE171 = {
  absorptionPerKm: [0.00065, 0.00188, 0.000085],
  peakKm: 25, widthKm: 15,
  tau: [0.00975, 0.0282, 0.001275],
  source: 'Bruneton-Neyret/Hillaire Chappuis, tent profile'
};
function ozoneDensity171(altKm) {
  var h = num(altKm, NaN);
  if (!Number.isFinite(h)) return 0;
  return clamp01(1 - Math.abs(h - OZONE171.peakKm) / OZONE171.widthKm);
}
function ozoneTau171() { return OZONE171.tau.slice(); }



function multipleScattering171(tauSun, albedo) {
  if (!Array.isArray(tauSun) || !Array.isArray(albedo)) return [0, 0, 0];
  return [0, 1, 2].map(function (i) {
    var t = num(tauSun[i], NaN), a = clamp01(num(albedo[i], 0));
    if (!Number.isFinite(t) || t <= 0) return 0;
    var e = Math.exp(-Math.min(t, 80));
    return a * (1 - e) * Math.sqrt(e);
  });
}




function msStrength171(eyeRadii) {
  var r = num(eyeRadii, NaN);
  if (!Number.isFinite(r)) return 1;
  return 1 - 0.65 * smoothstep(3, 60, Math.max(r, 0));
}




function airmass(sunElevationDeg) {
  var h = num(sunElevationDeg, 90);
  if (h <= 0) return Infinity;
  if (h >= 90) return 1;
  return 1 / (Math.sin(h * D2R) + 0.15 * Math.pow(h + 3.885, -1.253));
}








function umbraRadiusAt(bodyRadius, sunRadius, sunDistance, axialDistance) {
  var Rb = num(bodyRadius, 0), Rs = num(sunRadius, SUN_RADIUS_M);
  var D = Math.max(1, num(sunDistance, AU_M)), x = Math.max(0, num(axialDistance, 0));
  return Rb - x * (Rs - Rb) / D;
}
function penumbraRadiusAt(bodyRadius, sunRadius, sunDistance, axialDistance) {
  var Rb = num(bodyRadius, 0), Rs = num(sunRadius, SUN_RADIUS_M);
  var D = Math.max(1, num(sunDistance, AU_M)), x = Math.max(0, num(axialDistance, 0));
  return Rb + x * (Rs + Rb) / D;
}


function circleOverlapArea(r0, r1, d) {
  if (![r0, r1, d].every(Number.isFinite) || r0 < 0 || r1 < 0 || d < 0) return 0;
  if (d >= r0 + r1) return 0;
  if (d <= Math.abs(r1 - r0)) return Math.PI * Math.min(r0, r1) * Math.min(r0, r1);
  var a0 = r0 * r0 * Math.acos(clamp((d * d + r0 * r0 - r1 * r1) / (2 * d * r0), -1, 1));
  var a1 = r1 * r1 * Math.acos(clamp((d * d + r1 * r1 - r0 * r0) / (2 * d * r1), -1, 1));
  var a2 = 0.5 * Math.sqrt(Math.max(0,
    (-d + r0 + r1) * (d + r0 - r1) * (d - r0 + r1) * (d + r0 + r1)));
  return a0 + a1 - a2;
}








function eclipseShadow(options) {
  var o = opts(options);
  var sunPos = o.sunPosition || [AU_M, 0, 0];
  var bodyPos = o.bodyPosition || [0, 0, 0];
  var craftPos = o.spacecraftPosition || o.craftPosition || [0, 0, 0];
  var Rb = Math.max(0, num(o.bodyRadius, EARTH_RADIUS_M));
  var Rs = Math.max(0, num(o.sunRadius, SUN_RADIUS_M));

  if (![sunPos[0], sunPos[1], sunPos[2], bodyPos[0], bodyPos[1], bodyPos[2],
        craftPos[0], craftPos[1], craftPos[2]].every(Number.isFinite)) {
    return { factor: 0, obscuredFraction: 1, state: 'umbra',
      axialDistance: 0, perpendicularDistance: 0, umbraRadius: 0,
      penumbraRadius: 0, sunAngularRadiusDeg: 0,
      bodyAngularRadiusDeg: 0, separationDeg: 0 };
  }
  var toSun = vsub(sunPos, craftPos);
  var toBody = vsub(bodyPos, craftPos);
  var distSun = vnorm(toSun), distBody = vnorm(toBody);
  var sunBodyDist = vnorm(vsub(sunPos, bodyPos));
  var antiSun = vunit(vsub(bodyPos, sunPos));
  var rel = vsub(craftPos, bodyPos);
  var axial = vdot(rel, antiSun);
  var perp = Math.sqrt(Math.max(0, vdot(rel, rel) - axial * axial));
  var result = {
    factor: 1,
    obscuredFraction: 0,
    state: 'sunlit',
    axialDistance: axial,
    perpendicularDistance: perp,
    umbraRadius: umbraRadiusAt(Rb, Rs, sunBodyDist, axial),
    penumbraRadius: penumbraRadiusAt(Rb, Rs, sunBodyDist, axial)
  };
  if (distBody <= Rb) {
    result.factor = 0; result.obscuredFraction = 1; result.state = 'umbra';
    return result;
  }
  if (!(distSun > 0) || !(distBody > 0)) return result;
  var alphaSun = Math.asin(clamp(Rs / distSun, 0, 1));
  var alphaBody = Math.asin(clamp(Rb / distBody, 0, 1));
  var cosSep = clamp(vdot(vunit(toSun), vunit(toBody)), -1, 1);
  var sep = Math.acos(cosSep);
  var overlap = circleOverlapArea(alphaSun, alphaBody, sep);
  var obscured = clamp01(overlap / (Math.PI * alphaSun * alphaSun));
  result.obscuredFraction = obscured;
  result.factor = 1 - obscured;
  result.sunAngularRadiusDeg = alphaSun * R2D;
  result.bodyAngularRadiusDeg = alphaBody * R2D;
  result.separationDeg = sep * R2D;
  if (obscured <= 0) result.state = 'sunlit';
  else if (obscured >= 1 - 1e-12) result.state = 'umbra';
  else if (sep + alphaBody <= alphaSun) result.state = 'annular';
  else result.state = 'penumbra';
  return result;
}
















var SUN_RADIUS_KM = SUN_RADIUS_M / 1000;

function shadowCanReach(occluder, target) {




  if (!occluder || !target || !occluder.centreKm || !target.centreKm) return false;
  if (occluder.radiusKm != null && (!Number.isFinite(occluder.radiusKm) || occluder.radiusKm < 0)) return false;
  var oc = occluder.centreKm, tc = target.centreKm;
  if (![oc[0], oc[1], oc[2], tc[0], tc[1], tc[2]].every(Number.isFinite)) return false;
  var dSun = Math.hypot(oc[0], oc[1], oc[2]);
  if (!(dSun > 0)) return false;
  var ax = oc[0] / dSun, ay = oc[1] / dSun, az = oc[2] / dSun;
  var rx = tc[0] - oc[0], ry = tc[1] - oc[1], rz = tc[2] - oc[2];
  var axial = rx * ax + ry * ay + rz * az;
  if (axial < -target.radiusKm) return false;
  var perp2 = Math.max(0, (rx * rx + ry * ry + rz * rz) - axial * axial);
  var pen = penumbraRadiusAt(occluder.radiusKm, SUN_RADIUS_KM, dSun,
                             Math.max(0, axial));
  var reach = pen + target.radiusKm;
  return perp2 <= reach * reach;
}





function pointShadowFactor(pointKm, bodies, excludeId) {









  if (!pointKm || ![pointKm[0], pointKm[1], pointKm[2]].every(Number.isFinite)) return 0;
  if (!Array.isArray(bodies)) return 1;
  var factor = 1;
  _shadowProbe.centreKm = pointKm;
  var probe = _shadowProbe;
  for (var i = 0; i < bodies.length && i < 256; i++) {
    var b = bodies[i];
    if (!b || !b.centreKm) continue;
    if (b.id === excludeId) continue;
    if (!shadowCanReach(b, probe)) continue;
    var Rb = num(b.radiusKm, EARTH_RADIUS_M);
    var Rs = num(SUN_RADIUS_KM, SUN_RADIUS_M);
    var tsx = -pointKm[0], tsy = -pointKm[1], tsz = -pointKm[2];
    var tbx = b.centreKm[0] - pointKm[0],
        tby = b.centreKm[1] - pointKm[1],
        tbz = b.centreKm[2] - pointKm[2];
    var distSun = Math.hypot(tsx, tsy, tsz);
    var distBody = Math.hypot(tbx, tby, tbz);
    var f;
    if (distBody <= Rb) f = 0;
    else if (!(distSun > 0) || !(distBody > 0)) f = 1;
    else {
      var alphaSun = Math.asin(clamp(Rs / distSun, 0, 1));
      var alphaBody = Math.asin(clamp(Rb / distBody, 0, 1));
      var cosSep = clamp((tsx / distSun) * (tbx / distBody) +
                         (tsy / distSun) * (tby / distBody) +
                         (tsz / distSun) * (tbz / distBody), -1, 1);
      var sep = Math.acos(cosSep);
      var overlap = circleOverlapArea(alphaSun, alphaBody, sep);
      f = 1 - clamp01(overlap / (Math.PI * alphaSun * alphaSun));
    }
    if (f < factor) factor = f;
    if (factor <= 0) break;
  }
  probe.centreKm = null;
  return factor;
}
var _shadowProbe = { centreKm: null, radiusKm: 0 };












var REGOLITH173 = {
  moon: { w: 0.30, strength: 1, earthshine: 0.008 },
  mercury: { w: 0.25, strength: 0.85, earthshine: 0 },
  mars: { w: 0.45, strength: 0.55, earthshine: 0, opposition: 0.35 },
  regolithMoon: { w: 0.35, strength: 0.7, earthshine: 0 },
  source: 'estimated Hapke-style (LS+H), LROC/LOLA data in tree'
};
function hapkeH173(x, w) {
  var gamma = Math.sqrt(Math.max(0, 1 - clamp01(w)));
  var xc = Math.max(0, x);
  return (1 + 2 * xc) / (1 + 2 * xc * gamma);
}
function hapkeFactor173(mu0, mu, w, strength) {
  var a = num(mu0, NaN), b = num(mu, NaN),
      ww = num(w, NaN), st = num(strength, NaN);
  if (![a, b, ww, st].every(Number.isFinite) || st <= 0) return 1;
  ww = clamp(ww, 0.01, 0.95); st = clamp01(st);
  var m0 = clamp(a, 0, 1), m = clamp(b, 0.02, 1);
  var norm = 8 / Math.pow(hapkeH173(1, ww), 2);
  var f = norm / (4 * (m0 + m)) * hapkeH173(m0, ww) * hapkeH173(m, ww);
  f = clamp(f, 0.3, 12);
  return 1 + st * (f - 1);
}



function earthshine173(mu, muEarth, cosG, peak) {
  var a = num(mu, NaN), e = num(muEarth, NaN),
      c = num(cosG, NaN), pk = num(peak, NaN);
  if (![a, e, c, pk].every(Number.isFinite) || pk <= 0) return 0;
  var phase = Math.pow(clamp01((1 - clamp(c, -1, 1)) / 2), 1.5);
  var night = 1 - smoothstep(-0.10, 0.20, a);
  return pk * phase * night * clamp01(e);
}












var SHADOW_MAX_OCCLUDERS = 4;
var SHADOW_GLSL_COMMON = [
  'uniform vec3 uSunDirWorld;',
  'uniform float uSunDiscSin;',
  'uniform float uShadowActive;',
  'uniform vec3 uBodyCentreKm;',
  'uniform mat3 uBodyFrame;',
  'uniform float uKmPerLocalUnit;',
  'uniform vec3 uUmbraGlow;',
  'uniform float uOpposition;',
  'uniform vec2 uRegolith173;',
  'uniform float uEarthshine173;',
  'uniform float uNightEmissive;',
  'uniform vec4 uOccluders[' + SHADOW_MAX_OCCLUDERS + '];',
  'uniform vec3 uRingNormal;',
  'uniform float uRingInnerKm;',
  'uniform float uRingOuterKm;',
  'uniform float uRingOpacity;',
  'uniform float uRingAlphaTex;',
  'uniform sampler2D uRingAlphaMap;',
  'varying vec3 vShadowLocalPos;',
  'float shadowCircleOverlap(float r0, float r1, float d){',
  ' if(d >= r0 + r1) return 0.0;',
  ' if(d <= abs(r1 - r0)){ float m = min(r0, r1); return 3.14159265 * m * m; }',
  ' float a0 = r0 * r0 * acos(clamp((d*d + r0*r0 - r1*r1) / (2.0*d*r0), -1.0, 1.0));',
  ' float a1 = r1 * r1 * acos(clamp((d*d + r1*r1 - r0*r0) / (2.0*d*r1), -1.0, 1.0));',
  ' float a2 = 0.5 * sqrt(max(0.0, (-d+r0+r1)*(d+r0-r1)*(d-r0+r1)*(d+r0+r1)));',
  ' return a0 + a1 - a2;',
  '}',
  'float shadowDiscIrradiance(float mu, float s){',
  ' if(s <= 0.0) return max(mu, 0.0);',
  ' if(mu >= s) return mu;',
  ' if(mu <= -s) return 0.0;',
  ' float beta = sqrt(max(0.0, 1.0 - mu*mu));',
  ' float x0 = -mu / beta;',
  ' float a = clamp(x0 / s, -1.0, 1.0);',
  ' float root = sqrt(max(0.0, s*s - x0*x0));',
  ' float segArea = s*s*acos(a) - x0*root;',
  ' float segMoment = 0.6666667 * root*root*root;',
  ' return (mu*segArea + beta*segMoment) / (3.14159265*s*s);',
  '}',
  'vec3 shadowFactorAt(){',
  ' if(uShadowActive < 0.5) return vec3(1.0);',
  ' vec3 pKm = uBodyCentreKm + (uBodyFrame * normalize(vShadowLocalPos))',
  '   * (length(vShadowLocalPos) * uKmPerLocalUnit);',
  ' float distSun = length(pKm);',
  ' vec3 sunDir = -pKm / distSun;',
  ' float sunAng = asin(clamp(' + SUN_RADIUS_KM.toFixed(1) + ' / distSun, 0.0, 1.0));',
  ' float factor = 1.0;',
  ' for(int i = 0; i < ' + SHADOW_MAX_OCCLUDERS + '; i++){',
  '  vec4 occ = uOccluders[i];',
  '  if(occ.w <= 0.0) continue;',
  '  vec3 toOcc = occ.xyz - pKm;',
  '  float distOcc = length(toOcc);',
  '  if(distOcc <= occ.w){ factor = 0.0; continue; }',
  '  float occAng = asin(clamp(occ.w / distOcc, 0.0, 1.0));',
  '  float cosSep = dot(sunDir, toOcc / distOcc);',
  '  if(cosSep < cos(sunAng + occAng)) continue;',
  '  float sep = acos(clamp(cosSep, -1.0, 1.0));',
  '  float overlap = shadowCircleOverlap(sunAng, occAng, sep);',
  '  factor = min(factor, 1.0 - overlap / (3.14159265*sunAng*sunAng));',
  ' }',
  ' if(uRingOuterKm > 0.0 && factor > 0.0){',
  '  float denom = dot(sunDir, uRingNormal);',
  '  if(abs(denom) > 1e-12){',
  '   vec3 rel = uBodyCentreKm - pKm;',
  '   float t = dot(rel, uRingNormal) / denom;',
  '   if(t > 0.0){',
  '    vec3 hit = pKm + sunDir * t;',
  '    float r = length(hit - uBodyCentreKm);',
  '    float w = t * (' + SUN_RADIUS_KM.toFixed(1) + ' / distSun);',
  '    float edge = min(r - uRingInnerKm, uRingOuterKm - r);',
  '    float cover = smoothstep(-w, w, edge);',
  '    if(cover > 0.0){',
  '     float opacity = uRingOpacity;',
  '     if(uRingAlphaTex > 0.5){',
  '      float u = clamp((r - uRingInnerKm) / (uRingOuterKm - uRingInnerKm), 0.0, 1.0);',
  '      opacity *= texture2D(uRingAlphaMap, vec2(u, 0.5)).a;',
  '     }',
  '     factor = min(factor, 1.0 - cover * clamp(opacity, 0.0, 1.0));',
  '    }',
  '   }',
  '  }',
  ' }',
  ' return mix(uUmbraGlow, vec3(1.0), clamp(factor, 0.0, 1.0));',
  '}'
].join('\n');
var SHADOW_GLSL_VERTEX_COMMON = [
  'uniform vec3 uSunDirWorld;',
  'varying vec3 vShadowLocalPos;',
  'varying vec3 vSunDirView;'
].join('\n');
var SHADOW_GLSL_VERTEX_MAIN = [
  'vShadowLocalPos = position;',
  'vSunDirView = normalize((viewMatrix * vec4(uSunDirWorld, 0.0)).xyz);'
].join('\n');
var SHADOW_GLSL_DISC_WRAPPER = [
  'void RE_DirectDisc(const in IncidentLight directLight,',
  '  const in vec3 geometryPosition, const in vec3 geometryNormal,',
  '  const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal,',
  '  const in PhysicalMaterial material, inout ReflectedLight reflectedLight){',
  ' float mu = dot(geometryNormal, directLight.direction);',
  ' float s = uSunDiscSin;',





  ' if(uEarthshine173 > 0.0){',
  '  float cosG173 = clamp(dot(directLight.direction, geometryViewDir), -1.0, 1.0);',
  '  float ph173 = pow(clamp((1.0 - cosG173) * 0.5, 0.0, 1.0), 1.5);',
  '  float night173 = 1.0 - smoothstep(-0.10, 0.20, mu);',
  '  float muE173 = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);',
  '  reflectedLight.directDiffuse += material.diffuseColor * directLight.color',
  '    * (uEarthshine173 * ph173 * night173 * muE173) * vec3(0.75, 0.85, 1.0);',
  ' }',
  ' if(mu <= -s) return;',
  ' vec3 n2 = geometryNormal;',
  ' if(s > 0.0 && mu < s){',
  '  float f = shadowDiscIrradiance(mu, s);',
  '  float theta = acos(clamp(mu, -1.0, 1.0));',
  '  float phi = acos(clamp(f, 0.0, 1.0));',
  '  float tn = tan(theta - phi);',
  '  float t = tn / (sin(theta) - tn * mu);',
  '  n2 = normalize(geometryNormal + directLight.direction * t);',
  ' }',
  ' RE_Direct_Physical(directLight, geometryPosition, n2, geometryViewDir,',
  '   geometryClearcoatNormal, material, reflectedLight);',



  ' if(uRegolith173.y > 0.0){',
  '  float w173 = clamp(uRegolith173.x, 0.01, 0.95);',
  '  float gam173 = sqrt(max(0.0, 1.0 - w173));',
  '  float m0173 = clamp(mu, 0.0, 1.0);',
  '  float m173 = clamp(dot(geometryNormal, geometryViewDir), 0.02, 1.0);',
  '  float h0173 = (1.0 + 2.0*m0173) / (1.0 + 2.0*m0173*gam173);',
  '  float hm173 = (1.0 + 2.0*m173) / (1.0 + 2.0*m173*gam173);',
  '  float h1173 = 3.0 / (1.0 + 2.0*gam173);',
  '  float f173 = (8.0 / (h1173*h1173)) / (4.0*(m0173+m173)) * h0173 * hm173;',
  '  f173 = clamp(f173, 0.3, 12.0);',
  '  reflectedLight.directDiffuse *= 1.0 + clamp(uRegolith173.y, 0.0, 1.0) * (f173 - 1.0);',
  ' }',






  ' if(uOpposition > 0.0){',
  '  float cosA = clamp(dot(directLight.direction, geometryViewDir), -1.0, 1.0);',
  '  float tanHalf = sqrt(max(0.0, (1.0 - cosA) / max(1e-6, 1.0 + cosA)));',
  '  reflectedLight.directDiffuse *= 1.0 + uOpposition / (1.0 + tanHalf / 0.07);',
  ' }',
  '}'
].join('\n');





function makeShadowUniforms(THREE) {
  var occluders = [];
  for (var i = 0; i < SHADOW_MAX_OCCLUDERS; i++) {
    occluders.push(new THREE.Vector4(0, 0, 0, 0));
  }
  return {
    uSunDirWorld: { value: new THREE.Vector3(1, 0, 0) },
    uSunDiscSin: { value: 0 },
    uShadowActive: { value: 0 },
    uBodyCentreKm: { value: new THREE.Vector3() },
    uBodyFrame: { value: new THREE.Matrix3() },
    uKmPerLocalUnit: { value: 1 },
    uUmbraGlow: { value: new THREE.Vector3(0, 0, 0) },
    uOpposition: { value: 0 },
    uRegolith173: { value: new THREE.Vector2(0, 0) },
    uEarthshine173: { value: 0 },
    uNightEmissive: { value: 0 },
    uOccluders: { value: occluders },
    uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
    uRingInnerKm: { value: 0 },
    uRingOuterKm: { value: 0 },
    uRingOpacity: { value: 0 },
    uRingAlphaTex: { value: 0 },
    uRingAlphaMap: { value: null }
  };
}
















function patchBodyMaterial(material, options) {
  var o = opts(options);
  var THREE = o.THREE;
  var uniforms = o.uniforms || makeShadowUniforms(THREE);
  var chunk = (THREE && THREE.ShaderChunk &&
               THREE.ShaderChunk.lights_fragment_begin) || '';
  material.userData.shadowUniforms = uniforms;
  material.customProgramCacheKey = function () { return 'body-regolith-173'; };
  material.onBeforeCompile = function (shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>',
               '#include <common>\n' + SHADOW_GLSL_VERTEX_COMMON)
      .replace('#include <begin_vertex>',
               '#include <begin_vertex>\n' + SHADOW_GLSL_VERTEX_MAIN);
    var lightsBegin = chunk;
    if (lightsBegin) {
      lightsBegin = lightsBegin.replace(
        'getPointLightInfo( pointLight, geometryPosition, directLight );',
        'getPointLightInfo( pointLight, geometryPosition, directLight );\n' +
        '\t\tdirectLight.direction = normalize( vSunDirView );');



      var reCall = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
      var reDisc = 'RE_DirectDisc( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
      lightsBegin = lightsBegin.replace(reCall, reDisc);
      var dirAt = lightsBegin.indexOf('getDirectionalLightInfo');
      if (dirAt >= 0) {
        var head = lightsBegin.slice(0, dirAt);
        var tail = lightsBegin.slice(dirAt).replace(reCall, reDisc);
        lightsBegin = head + tail;
      }
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',
               '#include <common>\n' + SHADOW_GLSL_COMMON +
               '\nvarying vec3 vSunDirView;')
      .replace('#include <lights_physical_pars_fragment>',
               '#include <lights_physical_pars_fragment>\n' +
               SHADOW_GLSL_DISC_WRAPPER)







      .replace('#include <emissivemap_fragment>',
               '#include <emissivemap_fragment>\n' +
               'if(uNightEmissive > 0.5){' +
               ' vec3 nKm = uBodyFrame * normalize(vShadowLocalPos);' +
               ' float muKm = dot(nKm, -normalize(uBodyCentreKm));' +
               ' totalEmissiveRadiance *= 1.0 - smoothstep(-0.12, 0.08, muKm); }')
      .replace('#include <lights_fragment_begin>',
               lightsBegin || '#include <lights_fragment_begin>')
      .replace('#include <lights_fragment_end>',
               '#include <lights_fragment_end>\n' +
               '{ vec3 shadowF = shadowFactorAt();\n' +
               '  reflectedLight.directDiffuse *= shadowF;\n' +
               '  reflectedLight.directSpecular *= shadowF;\n' +
               '  reflectedLight.indirectDiffuse *= shadowF;\n' +
               '  reflectedLight.indirectSpecular *= shadowF; }');
  };
  return uniforms;
}







function starDisplayBrightness(magnitude) {
  var m = num(magnitude, 6.5);
  return clamp(1.9 * Math.pow(10, -0.16 * (m + 1.44)), 0.06, 2.4);
}







function bvTemperatureK(bv) {
  var b = clamp(num(bv, 0.4), -0.4, 3.5);
  return 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62));
}
function bvToRgb(bv) {
  var t = bvTemperatureK(bv) / 100;
  var r = t <= 66 ? 1 : clamp01(1.292936 * Math.pow(t - 60, -0.1332047));
  var g = t <= 66
    ? clamp01((99.470802 * Math.log(t) - 161.119568) / 255)
    : clamp01((288.122169 * Math.pow(t - 60, -0.0755148)) / 255);
  var b = t >= 66 ? 1
    : (t <= 19 ? 0 : clamp01((138.517731 * Math.log(t - 10) - 305.044793) / 255));
  var mx = Math.max(r, g, b, 1e-9);
  return [r / mx, g / mx, b / mx];
}










function limitingMagnitude(sunElevationDeg, kind) {
  var h = num(sunElevationDeg, -90);
  if (kind === 'airless') return clamp(6.5 - 0.65 * Math.max(0, h + 10), -2, 6.5);
  var span = kind === 'mars' ? 20 : 18;
  return -2 + 8.5 * Math.pow(clamp01(-h / span), 0.9);
}
function starVisibility(magnitude, limitMag) {
  return smoothstep(-0.75, 0.75, num(limitMag, 6.5) - num(magnitude, 6.5));
}


var STAR_BIN_MAG = [-0.5, 0.75, 2.25, 3.75, 5.5];












function deepSkySurfaceBrightness169(mag, sizeArcmin) {
  var m = num(mag, NaN), d = num(sizeArcmin, NaN);
  if (!Number.isFinite(m) || !(d > 0)) return null;
  return m + 2.5 * Math.log10(Math.PI * (d / 2) * (d / 2));
}
function deepSkyDisplay169(mag, sizeArcmin, focalPx) {
  var mu = deepSkySurfaceBrightness169(mag, sizeArcmin);
  if (mu == null) return null;
  var f = Math.max(1, num(focalPx, 1000));
  var diameterPx = sizeArcmin / 60 * D2R * f;
  return {
    mu: mu,
    diameterPx: diameterPx,



    pointPx: clamp(diameterPx, 1.6, 512),
    alpha: clamp(0.05 * Math.pow(10, -0.16 * (mu - 14.4)), 0.004, 0.6),


    visMag: clamp(mu - 8, num(mag, 6.5), 9)
  };
}



function starPsfPx169(mag) {
  return clamp(5.2 - 0.55 * (num(mag, 6.5) + 1.44), 1.6, 5.2);
}







function skyTau169(kind) {
  if (kind === 'airless') return [0, 0, 0];
  if (SKY_TAU_RGB[kind]) return SKY_TAU_RGB[kind];

  var t = scatteringCoefficients({}).tauTotal;
  return [t[0] + OZONE171.tau[0], t[1] + OZONE171.tau[1],
          t[2] + OZONE171.tau[2]];
}
function skyAirColumn169(altitudeM, kind) {
  if (kind === 'airless') return 0;
  var h = kind === 'mars' ? 11100 : 8500;
  return Math.exp(-Math.max(0, num(altitudeM, 0)) / h);
}
function skyExtinction169(cosZenith, airColumn, kind) {
  var col = clamp01(num(airColumn, 0));
  if (!col) return [1, 1, 1];
  var tau = skyTau169(kind);
  var am = Math.min(1 / Math.max(num(cosZenith, 1), 0.04), 25);
  return [Math.exp(-tau[0] * am * col),
          Math.exp(-tau[1] * am * col),
          Math.exp(-tau[2] * am * col)];
}









var SKY_BASE_EXPOSURE = 1.06;
function skyRig(o) {
  o = opts(o);
  var sunAlt = num(o.sunElevationDeg, 90);
  var altM = Math.max(0, num(o.altitudeM, 0));
  var kind = typeof o.kind === 'string' ? o.kind : 'earth';
  var cabin = !!o.cabin;
  var mLim = limitingMagnitude(sunAlt, kind);
  if (kind !== 'airless') {
    var topM = kind === 'mars' ? 60000 : 80000;
    mLim = Math.max(mLim, -2 + 8.5 * smoothstep(0.3, 1, altM / topM));
  }
  mLim = clamp(mLim, -2, 6.5);
  return {
    exposure: SKY_BASE_EXPOSURE * (cabin ? 0.78 : 1),
    baseExposure: SKY_BASE_EXPOSURE,
    limitingMag: mLim,
    deepSkyOpacity: starVisibility(5.5, mLim),
    starOpacity: starVisibility(2.25, mLim),
    daylight: sunAlt > 0 && altM < (kind==='mars'?60000:80000) && kind !== 'airless'
  };
}







var SKY_TAU_RGB = {
  mars: [0.30, 0.40, 0.55],
  titan: [0.80, 1.00, 1.30]
};










var _skyTauCache = {}, _skyRefCache = {};
function skyTauKey(bodyId) {
  return Object.prototype.hasOwnProperty.call(SKY_TAU_RGB, bodyId) ? bodyId : '';
}
function skyTau(bodyId) {
  var key = skyTauKey(bodyId);
  var tau = _skyTauCache[key];
  if (!tau) {
    if (key) tau = SKY_TAU_RGB[key];
    else { var t0 = scatteringCoefficients({}).tauTotal;
      tau = [t0[0] + OZONE171.tau[0], t0[1] + OZONE171.tau[1],
             t0[2] + OZONE171.tau[2]]; }
    _skyTauCache[key] = tau;
  }
  return tau;
}
function sunTransmittanceRgb(sunElevationDeg, bodyId) {
  var h = num(sunElevationDeg, 45);
  if (h <= 0) return [0, 0, 0];
  var tau = skyTau(bodyId);
  var m = airmass(h);
  return [Math.exp(-tau[0] * m), Math.exp(-tau[1] * m), Math.exp(-tau[2] * m)];
}






function skyTintFactors(sunElevationDeg, bodyId) {
  var h = num(sunElevationDeg, 45);
  var key = skyTauKey(bodyId);
  var ref = _skyRefCache[key];
  if (!ref) ref = _skyRefCache[key] = sunTransmittanceRgb(50, bodyId);
  var tau = skyTau(bodyId);
  var m = airmass(Math.max(h, 0.05));
  var r0 = ref[0] > 0 ? Math.exp(-tau[0] * m) / ref[0] : 0;
  var r1 = ref[1] > 0 ? Math.exp(-tau[1] * m) / ref[1] : 0;
  var r2 = ref[2] > 0 ? Math.exp(-tau[2] * m) / ref[2] : 0;
  var twilight = h >= 0 ? 1 : Math.exp(h / 3.5);
  var mx = Math.max(r0, r1, r2, 1e-9);
  return {
    sun: [clamp01(r0 / mx), clamp01(r1 / mx), clamp01(r2 / mx)],
    sunBrightness: clamp01(mx * twilight),






    zen: [clamp01((0.25 + 0.75 * Math.pow(r0, 0.25)) * twilight),
          clamp01((0.25 + 0.75 * Math.pow(r1, 0.25)) * twilight),
          clamp01((0.25 + 0.75 * Math.pow(r2, 0.25)) * twilight)],
    hor: [clamp01((0.30 + 0.70 * Math.sqrt(r0)) * twilight),
          clamp01((0.30 + 0.70 * Math.sqrt(r1)) * twilight),
          clamp01((0.30 + 0.70 * Math.sqrt(r2)) * twilight)]
  };
}




var UniverseEnv = {
  version: '1.0.0',
  constants: {
    SOLAR_CONSTANT_WM2: SOLAR_CONSTANT_WM2,
    AU_M: AU_M, AU_KM: AU_KM,
    SPEED_OF_LIGHT_MS: SPEED_OF_LIGHT_MS,
    SUN_RADIUS_M: SUN_RADIUS_M,
    EARTH_RADIUS_M: EARTH_RADIUS_M,
    STANDARD_PRESSURE_PA: STANDARD_PRESSURE_PA,
    STANDARD_TEMP_K: STANDARD_TEMP_K
  },
  rayleighCoefficient: rayleighCoefficient,
  mieCoefficient: mieCoefficient,
  scatteringCoefficients: scatteringCoefficients,
  OZONE171: OZONE171, ozoneDensity171: ozoneDensity171,
  ozoneTau171: ozoneTau171,
  multipleScattering171: multipleScattering171,
  msStrength171: msStrength171,
  airmass: airmass,
  starDisplayBrightness: starDisplayBrightness,
  bvTemperatureK: bvTemperatureK,
  bvToRgb: bvToRgb,
  limitingMagnitude: limitingMagnitude,
  starVisibility: starVisibility,
  STAR_BIN_MAG: STAR_BIN_MAG,
  deepSkySurfaceBrightness169: deepSkySurfaceBrightness169,
  deepSkyDisplay169: deepSkyDisplay169,
  starPsfPx169: starPsfPx169,
  skyTau169: skyTau169,
  skyAirColumn169: skyAirColumn169,
  skyExtinction169: skyExtinction169,
  skyRig: skyRig,
  SKY_BASE_EXPOSURE: SKY_BASE_EXPOSURE,
  sunTransmittanceRgb: sunTransmittanceRgb,
  skyTintFactors: skyTintFactors,
  umbraRadiusAt: umbraRadiusAt,
  penumbraRadiusAt: penumbraRadiusAt,
  eclipseShadow: eclipseShadow,
  shadowCanReach: shadowCanReach,
  pointShadowFactor: pointShadowFactor,
  REGOLITH173: REGOLITH173, hapkeH173: hapkeH173,
  hapkeFactor173: hapkeFactor173, earthshine173: earthshine173,
  makeShadowUniforms: makeShadowUniforms,
  patchBodyMaterial: patchBodyMaterial,
  SHADOW_MAX_OCCLUDERS: SHADOW_MAX_OCCLUDERS,



  _registerObservation: function (factory) {
    Object.assign(UniverseEnv, factory({
      num: num, clamp: clamp, vnorm: vnorm, vsub: vsub,
      SUN_RADIUS_KM: SUN_RADIUS_KM, shadowCanReach: shadowCanReach
    }));
    return UniverseEnv;
  },
  _registerLibrary: function (factory) {
    Object.assign(UniverseEnv, factory({
      clamp: clamp, clamp01: clamp01, smoothstep: smoothstep, num: num,
      opts: opts, rgbToHex: rgbToHex, D2R: D2R, R2D: R2D,
      vdot: vdot, vnorm: vnorm, vunit: vunit, vsub: vsub, vadd: vadd,
      SOLAR_CONSTANT_WM2: SOLAR_CONSTANT_WM2, AU_M: AU_M, AU_KM: AU_KM,
      SPEED_OF_LIGHT_MS: SPEED_OF_LIGHT_MS, SUN_RADIUS_M: SUN_RADIUS_M,
      EARTH_RADIUS_M: EARTH_RADIUS_M,
      STANDARD_PRESSURE_PA: STANDARD_PRESSURE_PA,
      STANDARD_TEMP_K: STANDARD_TEMP_K, SUN_RADIUS_KM: SUN_RADIUS_KM,
      scatteringCoefficients: scatteringCoefficients, airmass: airmass,
      eclipseShadow: eclipseShadow, pointShadowFactor: pointShadowFactor
    }));
    return UniverseEnv;
  }
};
root.UniverseEnv = UniverseEnv;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = UniverseEnv;
  if (typeof require === 'function') { try { require('./universe-env-observation.js'); require('./universe-env-library.js'); } catch (e) { if (!e || e.code !== 'MODULE_NOT_FOUND') throw e; } }
}
})(typeof window !== 'undefined' ? window : globalThis);
