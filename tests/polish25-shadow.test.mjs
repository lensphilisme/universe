import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-env.js';

const E = globalThis.UniverseEnv;
const AU = 149597870.7, RS = 695700;
const near = (a, b, tol, msg) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} +/- ${tol}`);

test('disc irradiance matches numeric uniform-disc integration', () => {
  // Independent check: integrate max(mu + beta*x, 0) over the disc
  // on a fine grid, normalise by pi*s^2.
  for (const [mu, s] of [[0, 0.00465], [0.002, 0.00465], [-0.003, 0.00465],
                         [0, 0.012], [0.006, 0.012], [-0.011, 0.012]]) {
    const beta = Math.sqrt(1 - mu * mu);
    let sum = 0; const N = 800;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = -s + 2 * s * (i + 0.5) / N, y = -s + 2 * s * (j + 0.5) / N;
      if (x * x + y * y <= s * s) sum += Math.max(0, mu + beta * x);
    }
    const numeric = sum * (2 * s / N) ** 2 / (Math.PI * s * s);
    near(E.discIrradiance(mu, s), numeric, 2e-5, `disc mu=${mu} s=${s}`);
  }
  // Outside the band: point-source Lambert / night.
  assert.equal(E.discIrradiance(0.5, 0.00465), 0.5);
  assert.equal(E.discIrradiance(-0.5, 0.00465), 0);
  // Terminator centre: 2s/(3pi), Earth s = sin(0.2665 deg).
  near(E.discIrradiance(0, RS / AU), 2 * (RS / AU) / (3 * Math.PI), 1e-12, 'mu=0');
});

test('disc tilt makes saturate(dot(n\',dir)) equal disc irradiance', () => {
  for (const mu of [-0.004, -0.001, 0, 0.002, 0.004]) {
    const s = RS / AU, t = E.discTiltT(mu, s);
    // n in the plane: n = (sqrt(1-mu^2), mu) with dir = (0,1)
    const nx = Math.sqrt(1 - mu * mu), ny = mu;
    const px = nx, py = ny + t;
    const dot = py / Math.hypot(px, py);
    near(dot, E.discIrradiance(mu, s), 1e-9, `tilt mu=${mu}`);
  }
  assert.equal(E.discTiltT(0.5, RS / AU), 0);
  assert.equal(E.discTiltT(-0.5, RS / AU), 0);
});

test('lunar eclipse: Earth umbra/penumbra at the Moon (true km)', () => {
  // Sun at origin, Earth at 1 AU, Moon 384400 km anti-sunward.
  const earth = { id: 'earth', centreKm: [AU, 0, 0], radiusKm: 6371 };
  const moonCentre = [AU + 384400, 0, 0];
  // Analytic cone radii at the Moon's distance.
  near(E.umbraRadiusAt(6371, RS, AU, 384400), 4600, 2, 'umbra radius km');
  near(E.penumbraRadiusAt(6371, RS, AU, 384400), 8175, 2, 'penumbra radius km');
  // Centre of the Moon on the shadow axis: total.
  assert.equal(E.surfaceShadowFactor(moonCentre, [earth]), 0);
  // Point offset 4600+1737 km: Moon limb just leaving umbra -> partial.
  const limb = [AU + 384400, 6337, 0];
  const fLimb = E.surfaceShadowFactor(limb, [earth]);
  assert.ok(fLimb > 0 && fLimb < 1, `limb partial, got ${fLimb}`);
  // Beyond penumbra radius: full sun, no shadow invented.
  assert.equal(E.surfaceShadowFactor([AU + 384400, 9000, 0], [earth]), 1);
  // Moon beside Earth (quadrature): no shadow.
  assert.equal(E.surfaceShadowFactor([AU, 384400, 0], [earth]), 1);
  // Occluder gate: Earth can reach the Moon entry, not vice versa at
  // quadrature geometry.
  const moon = { id: 'moon', centreKm: moonCentre, radiusKm: 1737.4 };
  assert.deepEqual(E.shadowOccludersFor(moon, [earth], 4).map(o => o.id), ['earth']);
  const moonQuad = { id: 'moon', centreKm: [AU, 384400, 0], radiusKm: 1737.4 };
  assert.deepEqual(E.shadowOccludersFor(moonQuad, [earth], 4), []);
});

test('solar eclipse: Moon shadow spot on Earth, annular at mean distance', () => {
  const moon = { id: 'moon', centreKm: [AU - 384400, 0, 0], radiusKm: 1737.4 };
  // Umbra cone falls ~50 km short at mean distance: annular, factor > 0.
  const fMean = E.surfaceShadowFactor([AU - 6371, 0, 0], [moon]);
  assert.ok(fMean > 0 && fMean < 0.2, `annular residual, got ${fMean}`);
  // At perigee distance 356400 km the umbra reaches: total.
  const moonPeri = { id: 'moon', centreKm: [AU - 356400, 0, 0], radiusKm: 1737.4 };
  assert.equal(E.surfaceShadowFactor([AU - 6371, 0, 0], [moonPeri]), 0);
  // 4000 km off axis: outside penumbra (3534 km at mean distance).
  assert.equal(E.surfaceShadowFactor([AU - 6371, 4000, 0], [moon]), 1);
});

test('Io shadow transit on Jupiter: umbra spot size from cone geometry', () => {
  const jupDist = 5.203 * AU;
  const io = { id: 'io', centreKm: [jupDist - 421700, 0, 0], radiusKm: 1821.6 };
  // Analytic: umbra radius at Jupiter's cloud tops ~1508 km,
  // penumbra ~2137 km (axial distance 421700-69911).
  near(E.umbraRadiusAt(1821.6, RS, jupDist, 421700 - 69911), 1508, 3, 'Io umbra');
  near(E.penumbraRadiusAt(1821.6, RS, jupDist, 421700 - 69911), 2137, 3, 'Io penumbra');
  const surface = [jupDist - 69911, 0, 0];
  assert.equal(E.surfaceShadowFactor(surface, [io]), 0);
  const fEdge = E.surfaceShadowFactor([jupDist - 69911, 1800, 0], [io]);
  assert.ok(fEdge > 0 && fEdge < 1, `penumbra edge partial, got ${fEdge}`);
  assert.equal(E.surfaceShadowFactor([jupDist - 69911, 3000, 0], [io]), 1);
  // Io behind Jupiter: Jupiter eclipses Io, Io does not shadow Jupiter.
  const ioBehind = { id: 'io', centreKm: [jupDist + 421700, 0, 0], radiusKm: 1821.6 };
  const jupiter = { id: 'jupiter', centreKm: [jupDist, 0, 0], radiusKm: 69911 };
  assert.deepEqual(E.shadowOccludersFor(jupiter, [ioBehind], 4), []);
  assert.deepEqual(E.shadowOccludersFor(
    { id: 'io', centreKm: ioBehind.centreKm, radiusKm: 1821.6 }, [jupiter], 4)
    .map(o => o.id), ['jupiter']);
  assert.equal(E.surfaceShadowFactor(ioBehind.centreKm, [jupiter]), 0);
});

test('mutual moon eclipse: Ganymede shadow on Europa', () => {
  const jupDist = 5.203 * AU;
  // Ganymede sunward of Europa along the sun line, both near Jupiter.
  const ganymede = { id: 'ganymede', centreKm: [jupDist - 1070400, 0, 0], radiusKm: 2634.1 };
  const europaCentre = [jupDist - 671000, 0, 0];
  assert.equal(E.surfaceShadowFactor(europaCentre, [ganymede]), 0);
  // Offset Europa by 20000 km perpendicular: no shadow.
  assert.equal(E.surfaceShadowFactor([jupDist - 671000, 20000, 0], [ganymede]), 1);
});

test('Saturn ring shadow on planet: solstice band, equinox collapse', () => {
  const satDist = 9.537 * AU, R = 58232;
  const centre = [satDist, 0, 0];
  // Ring normal tilted 26.73 deg from perpendicular-to-sun toward sun
  // (solstice): sun elevation over ring plane = 26.73 deg.
  const tilt = 26.73 * Math.PI / 180;
  const normalSol = [-Math.sin(tilt), Math.cos(tilt), 0];
  const ringSol = { centreKm: centre, normal: normalSol, innerKm: 66900, outerKm: 140000, opacity: 0.95 };
  // Winter-hemisphere point at latitude -45 deg, sun-facing
  // longitude. The shadow band starts poleward of the sun-elevation
  // latitude (26.73 deg at solstice, where the ring plane extension
  // meets the surface) and the annulus crossing radius here is
  // ~99,000 km, inside the main rings.
  const lat = -45 * Math.PI / 180;
  const pt = [satDist - R * Math.cos(lat), R * Math.sin(lat), 0];
  const fSol = E.ringShadowFactor(pt, ringSol, null);
  assert.ok(fSol < 0.2, `solstice ring shadow dark, got ${fSol}`);
  // Equinox: ring plane contains the sun direction; the same point
  // is clear of the (collapsed) shadow.
  const ringEq = { centreKm: centre, normal: [0, 1, 0], innerKm: 66900, outerKm: 140000, opacity: 0.95 };
  assert.equal(E.ringShadowFactor(pt, ringEq, null), 1);
  // Summer hemisphere point at solstice: sun ray misses annulus.
  const ptSummer = [satDist - R * Math.cos(lat), -R * Math.sin(lat), 0];
  assert.equal(E.ringShadowFactor(ptSummer, ringSol, null), 1);
  // Opacity profile: Cassini-division-like gap lets sun through.
  const gap = r => (r > 117500 && r < 122200) ? 0 : 0.95;
  const fGap = E.ringShadowFactor(pt, ringSol, gap);
  assert.ok(fGap >= fSol, 'gap profile never darker than uniform');
});

test('planet shadow on rings: annulus point behind Saturn is dark', () => {
  const satDist = 9.537 * AU, R = 58232;
  const saturn = { id: 'saturn', centreKm: [satDist, 0, 0], radiusKm: R };
  // Ring point at 100000 km anti-sunward in the ring plane (equinox
  // geometry, ring plane = xz): inside Saturn's umbra (radius at
  // 100000 km axial ~ R - 100000*(RS-R)/satDist ~ 53700 km... point
  // on axis) -> factor 0. Point at 100000 km perpendicular: lit.
  assert.equal(E.surfaceShadowFactor([satDist + 100000, 0, 0], [saturn]), 0);
  assert.equal(E.surfaceShadowFactor([satDist, 100000, 0], [saturn]), 1);
});

test('spacecraft penumbra: partial factor, not binary', () => {
  const earth = { id: 'earth', centreKm: [AU, 0, 0], radiusKm: 6371 };
  // LEO craft 6771 km from centre, offset so it sits in penumbra.
  const f = E.pointShadowFactor([AU + 6771, 6370, 0], [earth], null);
  assert.ok(f > 0 && f < 1, `penumbra partial, got ${f}`);
  assert.equal(E.pointShadowFactor([AU + 6771, 0, 0], [earth], null), 0);
  assert.equal(E.pointShadowFactor([AU - 6771, 0, 0], [earth], null), 1);
});

test('occluder selection caps at shader array size, strongest first', () => {
  const target = { id: 't', centreKm: [AU + 500000, 0, 0], radiusKm: 1000 };
  const cands = [];
  for (let i = 0; i < 7; i++) {
    cands.push({ id: 'c' + i, centreKm: [AU + i * 1000, i * 10, 0], radiusKm: 500 + i * 500 });
  }
  const active = E.shadowOccludersFor(target, cands, E.SHADOW_MAX_OCCLUDERS);
  assert.equal(active.length, 4);
  assert.equal(active[0].id, 'c6'); // largest angular size first
});

test('shader patch applies to vendored three chunk text', () => {
  globalThis.self = globalThis;
  const src = readFileSync(new URL('../lib/three.min.js', import.meta.url), 'utf8');
  eval(src);
  const THREE = globalThis.THREE;
  assert.ok(THREE && THREE.ShaderChunk.lights_fragment_begin);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const uniforms = E.patchBodyMaterial(mat, { THREE });
  assert.equal(mat.customProgramCacheKey(), 'body-regolith-173' /* polish28: surge + night-emissive in same patched family */);
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  mat.onBeforeCompile(shader);
  // Uniforms wired, shared object identity preserved.
  assert.equal(shader.uniforms.uOccluders, uniforms.uOccluders);
  assert.equal(shader.uniforms.uOccluders.value.length, 4);
  const fs = shader.fragmentShader, vs = shader.vertexShader;
  assert.ok(vs.includes('vShadowLocalPos = position;'));
  assert.ok(vs.includes('vSunDirView'));
  assert.ok(fs.includes('vec3 shadowFactorAt()'));
  assert.ok(fs.includes('void RE_DirectDisc('));
  assert.ok(fs.includes('directLight.direction = normalize( vSunDirView );'));
  // Point + directional loops use disc; spot/sun loops stay stock.
  assert.equal(fs.split('RE_DirectDisc( directLight').length - 1, 2);
  assert.ok(fs.includes('reflectedLight.directDiffuse *= shadowF;'));
  assert.ok(fs.includes('reflectedLight.indirectDiffuse *= shadowF;'));
  // No unresolved injection anchors left behind.
  assert.ok(!fs.includes('SHADOW_GLSL'));
  // Shared uniforms (globe + clouds) keep one object.
  const cloud = new THREE.MeshStandardMaterial({ transparent: true });
  const u2 = E.patchBodyMaterial(cloud, { THREE, uniforms });
  assert.equal(u2, uniforms);
});

test('app wiring pins: patch sites, updater, cones, factors', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  for (const pin of [
    'UniverseEnv.patchBodyMaterial(mat,{THREE:THREE})',
    'patchBodyMaterial(cloudMat',
    'patchBodyMaterial(ringMat',
    'moonShadowUniforms=window.UniverseEnv?UniverseEnv.patchBodyMaterial(mat',
    'updateShadowUniforms(); /* polish25 */',
    'shadowFactorAtKm(craftKm,view.id)',
    'sky.eclipseFactor=eclipseF',
    'earthPenumbra=isSimulationEntry()?_eclipseDummy():shadowCone(1.83,1,0.10)', /* deep-local-50 eclipse cones observatory-only */
    '!simTrueScaleActive()',
    'uRingAlphaMap.value=t',
  ]) assert.ok(app.includes(pin), `missing pin: ${pin}`);
  // Fixed-direction fill light deleted; rings no longer unlit basic.
  assert.ok(!app.includes('var fill=new THREE.DirectionalLight'));
  assert.ok(!app.includes("new THREE.MeshBasicMaterial({color:el.id==='saturn'"));
});
