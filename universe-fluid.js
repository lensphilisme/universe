/* universe-fluid.js — smoke / exhaust fluid core + performance helpers
 * for the Universe app (phase 3, workstream B).
 *
 * Classic script, no dependencies. In the browser it publishes
 * window.UniverseFluid; under Node it also sets module.exports (and
 * globalThis.UniverseFluid), so tests can import it for its side effect
 * exactly like universe-env.js.
 *
 * What is real here:
 *   - CPU solver: MAC staggered-grid incompressible flow (velocity on
 *     cell faces, density/temperature/pressure at cell centres) with
 *     semi-Lagrangian advection, buoyancy from temperature, vorticity
 *     confinement (Fedkiw et al.), optional explicit viscosity, and a
 *     pressure projection whose discrete divergence / gradient /
 *     Laplacian operators are mutually consistent, so projection
 *     measurably drives divergence toward zero (Jacobi iterations).
 *   - Exhaust plume model: isentropic pressure matching + Prandtl-Meyer
 *     turning for the expansion half-angle, area-Mach relation for the
 *     expansion ratio, empirical shock-diamond (shock-cell) spacing,
 *     deluge steam rate from an energy balance, and Beer-Lambert
 *     optical depth marched through a density grid for self-shadowing.
 *   - GPU path: WGSL compute shader source (advect / forces /
 *     divergence / Jacobi pressure / project passes) and a WebGL2
 *     ray-march fragment fallback with a short light march, plus a
 *     pure capability selector. Shader strings are validated only
 *     structurally under Node; compiling them is a browser job.
 *   - Performance helpers: adaptive quality-tier controller (frame-time
 *     EMA + hysteresis + cooldown), a GPU memory-budget tracker, and a
 *     context-loss recovery state machine. All pure and deterministic.
 *
 * Honest limits:
 *   - This is a visual smoke solver, not validated CFD: no turbulence
 *     model, no combustion chemistry, no compressibility in the grid
 *     solve (plume compressibility lives in the analytic plume model).
 *   - The CPU grid is practical to about 48^3 cells in 3D (128^2 in 2D)
 *     at interactive rates in JS; larger grids belong on the GPU path.
 *     Jacobi pressure iteration converges slowly on low-frequency error,
 *     so divergence is reduced, not annihilated, at low iteration counts.
 *   - The GPU shader path is collocated (velocity at cell centres, wide
 *     central-difference stencils), unlike the CPU MAC grid; its
 *     projection is therefore approximate in a way the CPU one is not.
 *   - Plume angles/ratios are capped for visual/source sizing (half-angle
 *     <= 80 deg, expansion ratio <= 1000); uncapped vacuum expansion is
 *     unbounded and not useful as a source size.
 */
(function (root) {
'use strict';

/* ---------- small helpers ---------- */
/* deep-local-104: clamp(NaN) returned NaN, so a NaN sample
 * coordinate / turning angle poisoned positions and brightness
 * downstream. NaN reads as the low bound (fail-closed edge);
 * every finite input is bit-identical. */
function clamp(x, lo, hi) { return !(x >= lo) ? lo : (x > hi ? hi : x); }
function clamp01(x) { return clamp(x, 0, 1); }
function num(v, fallback) {
  var n = (v === undefined || v === null) ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function opts(o) { return (o && typeof o === 'object') ? o : {}; }
var D2R = Math.PI / 180;
var R2D = 180 / Math.PI;

/* ======================================================================
 * MAC staggered-grid fluid solver (2D when nz === 1, else 3D)
 * ======================================================================
 * Layout (cell units internally, world units at the API surface):
 *   u faces: (nx+1) x ny x nz,  face i at x = i*h
 *   v faces: nx x (ny+1) x nz,  face j at y = j*h
 *   w faces: nx x ny x (nz+1),  face k at z = k*h   (3D only)
 *   density / temperature / pressure / divergence: nx x ny x nz centres
 * Domain is [0, nx*h] x [0, ny*h] x [0, nz*h]; +y is up (buoyancy).
 *
 * Projection solves Lap(p) = div(u) by Jacobi iteration and subtracts
 * grad(p) from the faces (p is an impulse potential; dt is absorbed).
 * Because div, grad and Lap use the matching MAC stencils, the residual
 * divergence after projection is exactly div - Lap(p), so more Jacobi
 * iterations monotonically approach a divergence-free field (up to the
 * slow low-frequency Jacobi modes noted in the header).
 *
 * boundary: 'walls' (default) zeroes normal velocity on domain faces —
 * net boundary flux is then zero and the Neumann pressure problem is
 * solvable. 'open' copies the nearest interior face velocity outward;
 * a net outflow then leaves a matching mean divergence residual, which
 * is physical for an incompressible solve without inflow.
 */
function createFluidSolver(options) {
  var o = opts(options);
  var nx = Math.max(4, Math.round(num(o.nx, num(o.gridSize, 32))));
  var ny = Math.max(4, Math.round(num(o.ny, nx)));
  var nz = Math.max(1, Math.round(num(o.nz, 1)));
  /* deep-local-104: dimensions were unbounded — a corrupt/hostile
   * grid (100000x100000) attempted a multi-GB Float32 allocation
   * and killed the tab instead of failing honestly. Live callers
   * use <=16^3 (worker/launch) and the header's practical CPU
   * ceiling is 48^3 / 128^2; cap well above both (512/axis,
   * 2^20 cells ~64 MiB of fields) and throw before allocating.
   * The launch caller already catches solver construction. */
  if (nx > 512 || ny > 512 || nz > 512 || nx * ny * nz > 1048576) {
    throw RangeError('Fluid grid too large: ' + nx + 'x' + ny + 'x' + nz);
  }
  var dim = nz > 1 ? 3 : 2;
  var h = Math.max(1e-6, num(o.cellSize, 1));
  var boundary = o.boundary === 'open' ? 'open' : 'walls';

  var cells = nx * ny * nz;
  var u = new Float32Array((nx + 1) * ny * nz);
  var v = new Float32Array(nx * (ny + 1) * nz);
  var w = dim === 3 ? new Float32Array(nx * ny * (nz + 1)) : new Float32Array(0);
  var density = new Float32Array(cells);
  var temperature = new Float32Array(cells);
  var pressure = new Float32Array(cells);
  var divergence = new Float32Array(cells);
  /* scratch */
  var uNext = new Float32Array(u.length);
  var vNext = new Float32Array(v.length);
  var wNext = new Float32Array(w.length);
  var densityNext = new Float32Array(cells);
  var temperatureNext = new Float32Array(cells);
  var pressureNext = new Float32Array(cells);
  var uc = new Float32Array(cells), vc = new Float32Array(cells),
      wc = new Float32Array(cells);
  var curlX = new Float32Array(cells), curlY = new Float32Array(cells),
      curlZ = new Float32Array(cells);
  var forceX = new Float32Array(cells), forceY = new Float32Array(cells),
      forceZ = new Float32Array(cells);

  var params = {
    /* deep-local-104: unbounded iterations hung step() (tiers cap
     * at 64, worker at 24); 512 is far above every legit caller. */
    jacobiIterations: clamp(Math.round(num(o.jacobiIterations, 60)), 1, 512),
    buoyancy: num(o.buoyancy, 1.0),          // accel per unit (T - T_ambient)
    smokeWeight: num(o.smokeWeight, 0.2),    // accel per unit density (sinks)
    ambientTemperature: num(o.ambientTemperature, 0),
    confinement: num(o.confinement, 1.0),     // Fedkiw epsilon; 0 disables
    viscosity: Math.max(0, num(o.viscosity, 0)),
    densityDissipation: Math.max(0, num(o.densityDissipation, 0.05)),
    temperatureDissipation: Math.max(0, num(o.temperatureDissipation, 0.15))
  };

  function ci(i, j, k) { return i + nx * (j + ny * k); }
  function ui(i, j, k) { return i + (nx + 1) * (j + ny * k); }
  function vi(i, j, k) { return i + nx * (j + (ny + 1) * k); }
  function wi(i, j, k) { return i + nx * (j + ny * k); }
  function clampI(i, n) { return i < 0 ? 0 : (i > n - 1 ? n - 1 : i); }

  /* Trilinear sample of a field whose grid points sit at index-space
   * coordinates (0..dx-1, 0..dy-1, 0..dz-1). Caller converts world
   * position to that field's index space. Out-of-range clamps. */
  function sampleGrid(field, dx, dy, dz, x, y, z) {
    x = clamp(x, 0, dx - 1); y = clamp(y, 0, dy - 1); z = clamp(z, 0, dz - 1);
    var x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
    var x1 = Math.min(x0 + 1, dx - 1), y1 = Math.min(y0 + 1, dy - 1),
        z1 = Math.min(z0 + 1, dz - 1);
    var fx = x - x0, fy = y - y0, fz = z - z0;
    function at(i, j, k) { return field[i + dx * (j + dy * k)]; }
    var c00 = at(x0, y0, z0) * (1 - fx) + at(x1, y0, z0) * fx;
    var c10 = at(x0, y1, z0) * (1 - fx) + at(x1, y1, z0) * fx;
    var c01 = at(x0, y0, z1) * (1 - fx) + at(x1, y0, z1) * fx;
    var c11 = at(x0, y1, z1) * (1 - fx) + at(x1, y1, z1) * fx;
    var sampled = (c00 * (1 - fy) + c10 * fy) * (1 - fz) +
           (c01 * (1 - fy) + c11 * fy) * fz;
    /* deep-local-104: a NaN field cell (direct field write) made
     * every sample NaN and poisoned advection; unknown reads 0.
     * Finite fields are bit-identical. */
    return Number.isFinite(sampled) ? sampled : 0;
  }
  /* World position -> each field's index space (centres at (i+0.5)*h). */
  function sampleU(x, y, z) {
    return sampleGrid(u, nx + 1, ny, nz, x / h, y / h - 0.5, z / h - 0.5);
  }
  function sampleV(x, y, z) {
    return sampleGrid(v, nx, ny + 1, nz, x / h - 0.5, y / h, z / h - 0.5);
  }
  function sampleW(x, y, z) {
    return dim === 3
      ? sampleGrid(w, nx, ny, nz + 1, x / h - 0.5, y / h - 0.5, z / h) : 0;
  }
  function sampleVelocity(x, y, z, out) {
    out = out || [0, 0, 0];
    out[0] = sampleU(x, y, z);
    out[1] = sampleV(x, y, z);
    out[2] = sampleW(x, y, z);
    return out;
  }
  function sampleDensity(x, y, z) {
    return sampleGrid(density, nx, ny, nz, x / h - 0.5, y / h - 0.5, z / h - 0.5);
  }
  function sampleTemperature(x, y, z) {
    return sampleGrid(temperature, nx, ny, nz,
      x / h - 0.5, y / h - 0.5, z / h - 0.5);
  }

  /* Initialise from analytic fields fn(x, y, z) in world coordinates.
   * Velocity is sampled at each face's own position (true MAC init). */
  function setVelocityField(fn) {
    var i, j, k, r;
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i <= nx; i++) {
        r = fn(i * h, (j + 0.5) * h, (k + 0.5) * h);
        u[ui(i, j, k)] = num(r && r[0], 0);
      }
    for (k = 0; k < nz; k++) for (j = 0; j <= ny; j++)
      for (i = 0; i < nx; i++) {
        r = fn((i + 0.5) * h, j * h, (k + 0.5) * h);
        v[vi(i, j, k)] = num(r && r[1], 0);
      }
    if (dim === 3) for (k = 0; k <= nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        r = fn((i + 0.5) * h, (j + 0.5) * h, k * h);
        w[wi(i, j, k)] = num(r && r[2], 0);
      }
  }
  function setScalarField(field, fn) {
    for (var k = 0; k < nz; k++) for (var j = 0; j < ny; j++)
      for (var i = 0; i < nx; i++) {
        field[ci(i, j, k)] =
          num(fn((i + 0.5) * h, (j + 0.5) * h, (k + 0.5) * h), 0);
      }
  }

  function enforceBoundary() {
    var i, j, k;
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++) {
      if (boundary === 'walls') { u[ui(0, j, k)] = 0; u[ui(nx, j, k)] = 0; }
      else { u[ui(0, j, k)] = u[ui(1, j, k)]; u[ui(nx, j, k)] = u[ui(nx - 1, j, k)]; }
    }
    for (k = 0; k < nz; k++) for (i = 0; i < nx; i++) {
      if (boundary === 'walls') { v[vi(i, 0, k)] = 0; v[vi(i, ny, k)] = 0; }
      else { v[vi(i, 0, k)] = v[vi(i, 1, k)]; v[vi(i, ny, k)] = v[vi(i, ny - 1, k)]; }
    }
    if (dim === 3) for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      if (boundary === 'walls') { w[wi(i, j, 0)] = 0; w[wi(i, j, nz)] = 0; }
      else { w[wi(i, j, 0)] = w[wi(i, j, 1)]; w[wi(i, j, nz)] = w[wi(i, j, nz - 1)]; }
    }
  }

  /* Semi-Lagrangian advection: trace each face centre / cell centre
   * backward through the current velocity and resample. Unconditionally
   * stable; numerical diffusion grows with dt and shrinks with grid. */
  var velScratch = [0, 0, 0];
  function advectVelocity(dt) {
    var i, j, k, x, y, z;
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i <= nx; i++) {
        x = i * h; y = (j + 0.5) * h; z = (k + 0.5) * h;
        sampleVelocity(x, y, z, velScratch);
        uNext[ui(i, j, k)] = sampleU(
          x - velScratch[0] * dt, y - velScratch[1] * dt, z - velScratch[2] * dt);
      }
    for (k = 0; k < nz; k++) for (j = 0; j <= ny; j++)
      for (i = 0; i < nx; i++) {
        x = (i + 0.5) * h; y = j * h; z = (k + 0.5) * h;
        sampleVelocity(x, y, z, velScratch);
        vNext[vi(i, j, k)] = sampleV(
          x - velScratch[0] * dt, y - velScratch[1] * dt, z - velScratch[2] * dt);
      }
    if (dim === 3) for (k = 0; k <= nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        x = (i + 0.5) * h; y = (j + 0.5) * h; z = k * h;
        sampleVelocity(x, y, z, velScratch);
        wNext[wi(i, j, k)] = sampleW(
          x - velScratch[0] * dt, y - velScratch[1] * dt, z - velScratch[2] * dt);
      }
    u.set(uNext); v.set(vNext); if (dim === 3) w.set(wNext);
  }
  function advectScalars(dt) {
    var i, j, k, x, y, z, bx, by, bz;
    var dDecay = Math.exp(-params.densityDissipation * dt);
    var tDecay = Math.exp(-params.temperatureDissipation * dt);
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        x = (i + 0.5) * h; y = (j + 0.5) * h; z = (k + 0.5) * h;
        sampleVelocity(x, y, z, velScratch);
        bx = x - velScratch[0] * dt;
        by = y - velScratch[1] * dt;
        bz = z - velScratch[2] * dt;
        var idx = ci(i, j, k);
        densityNext[idx] = Math.max(0, sampleDensity(bx, by, bz)) * dDecay;
        temperatureNext[idx] = sampleTemperature(bx, by, bz) * tDecay;
      }
    density.set(densityNext);
    temperature.set(temperatureNext);
  }

  /* Buoyancy: hot cells accelerate up, dense smoke sags. Applied on
   * v faces from the average of the two adjacent cells. */
  function applyBuoyancy(dt) {
    if (dt === 0) return;
    for (var k = 0; k < nz; k++) for (var j = 0; j <= ny; j++)
      for (var i = 0; i < nx; i++) {
        var below = ci(i, clampI(j - 1, ny), k);
        var above = ci(i, clampI(j, ny), k);
        var tempAvg = 0.5 * (temperature[below] + temperature[above]);
        var densAvg = 0.5 * (density[below] + density[above]);
        v[vi(i, j, k)] += dt * (params.buoyancy *
          (tempAvg - params.ambientTemperature) - params.smokeWeight * densAvg);
      }
  }

  /* Vorticity confinement (Fedkiw, Stam & Jensen 2001): force
   * f = epsilon * h * (N x omega), N = grad|omega| / |grad|omega||,
   * pushes velocity back toward vortex cores that advection diffused. */
  function applyVorticityConfinement(dt) {
    var eps = params.confinement;
    if (dt === 0 || eps === 0) return;
    var i, j, k, idx;
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        idx = ci(i, j, k);
        uc[idx] = 0.5 * (u[ui(i, j, k)] + u[ui(i + 1, j, k)]);
        vc[idx] = 0.5 * (v[vi(i, j, k)] + v[vi(i, j + 1, k)]);
        wc[idx] = dim === 3 ? 0.5 * (w[wi(i, j, k)] + w[wi(i, j, k + 1)]) : 0;
      }
    function d(field, i, j, k, axis) {
      var a = [i, j, k], b = [i, j, k];
      a[axis] = clampI(a[axis] - 1, [nx, ny, nz][axis]);
      b[axis] = clampI(b[axis] + 1, [nx, ny, nz][axis]);
      var span = (b[axis] - a[axis]) * h;
      return span > 0 ? (field[ci(b[0], b[1], b[2])] -
        field[ci(a[0], a[1], a[2])]) / span : 0;
    }
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        idx = ci(i, j, k);
        if (dim === 3) {
          curlX[idx] = d(wc, i, j, k, 1) - d(vc, i, j, k, 2);
          curlY[idx] = d(uc, i, j, k, 2) - d(wc, i, j, k, 0);
          curlZ[idx] = d(vc, i, j, k, 0) - d(uc, i, j, k, 1);
        } else {
          curlX[idx] = 0; curlY[idx] = 0;
          curlZ[idx] = d(vc, i, j, k, 0) - d(uc, i, j, k, 1);
        }
      }
    function curlMag(i, j, k) {
      var c = ci(clampI(i, nx), clampI(j, ny), clampI(k, nz));
      return Math.sqrt(curlX[c] * curlX[c] + curlY[c] * curlY[c] +
        curlZ[c] * curlZ[c]);
    }
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        idx = ci(i, j, k);
        var gx = (curlMag(i + 1, j, k) - curlMag(i - 1, j, k)) / (2 * h);
        var gy = (curlMag(i, j + 1, k) - curlMag(i, j - 1, k)) / (2 * h);
        var gz = dim === 3
          ? (curlMag(i, j, k + 1) - curlMag(i, j, k - 1)) / (2 * h) : 0;
        var gl = Math.sqrt(gx * gx + gy * gy + gz * gz);
        if (gl < 1e-12) { forceX[idx] = forceY[idx] = forceZ[idx] = 0; continue; }
        var nxn = gx / gl, nyn = gy / gl, nzn = gz / gl;
        var s = eps * h;
        forceX[idx] = s * (nyn * curlZ[idx] - nzn * curlY[idx]);
        forceY[idx] = s * (nzn * curlX[idx] - nxn * curlZ[idx]);
        forceZ[idx] = s * (nxn * curlY[idx] - nyn * curlX[idx]);
      }
    /* Cell forces -> faces (average of adjacent cells). */
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i <= nx; i++) {
        u[ui(i, j, k)] += dt * 0.5 * (forceX[ci(clampI(i - 1, nx), j, k)] +
          forceX[ci(clampI(i, nx), j, k)]);
      }
    for (k = 0; k < nz; k++) for (j = 0; j <= ny; j++)
      for (i = 0; i < nx; i++) {
        v[vi(i, j, k)] += dt * 0.5 * (forceY[ci(i, clampI(j - 1, ny), k)] +
          forceY[ci(i, clampI(j, ny), k)]);
      }
    if (dim === 3) for (k = 0; k <= nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        w[wi(i, j, k)] += dt * 0.5 * (forceZ[ci(i, j, clampI(k - 1, nz))] +
          forceZ[ci(i, j, clampI(k, nz))]);
      }
  }

  /* Explicit viscosity on interior faces; coefficient clamped to the
   * explicit-diffusion stability limit instead of substepping. */
  function applyViscosity(dt) {
    var nu = params.viscosity;
    if (dt === 0 || nu <= 0) return;
    var alpha = Math.min(dt * nu / (h * h), 0.9 / (2 * dim));
    var i, j, k;
    uNext.set(u); vNext.set(v); if (dim === 3) wNext.set(w);
    for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 1; i < nx; i++) {
        var idx = ui(i, j, k);
        var lap = u[ui(i - 1, j, k)] + u[ui(i + 1, j, k)] +
          u[ui(i, clampI(j - 1, ny), k)] + u[ui(i, clampI(j + 1, ny), k)] +
          (dim === 3 ? u[ui(i, j, clampI(k - 1, nz))] +
            u[ui(i, j, clampI(k + 1, nz))] : 2 * u[idx]) - 2 * dim * u[idx];
        uNext[idx] = u[idx] + alpha * lap;
      }
    for (k = 0; k < nz; k++) for (j = 1; j < ny; j++)
      for (i = 0; i < nx; i++) {
        var jdx = vi(i, j, k);
        var lapV = v[vi(clampI(i - 1, nx), j, k)] + v[vi(clampI(i + 1, nx), j, k)] +
          v[vi(i, j - 1, k)] + v[vi(i, j + 1, k)] +
          (dim === 3 ? v[vi(i, j, clampI(k - 1, nz))] +
            v[vi(i, j, clampI(k + 1, nz))] : 2 * v[jdx]) - 2 * dim * v[jdx];
        vNext[jdx] = v[jdx] + alpha * lapV;
      }
    if (dim === 3) for (k = 1; k < nz; k++) for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        var kdx = wi(i, j, k);
        var lapW = w[wi(clampI(i - 1, nx), j, k)] + w[wi(clampI(i + 1, nx), j, k)] +
          w[wi(i, clampI(j - 1, ny), k)] + w[wi(i, clampI(j + 1, ny), k)] +
          w[wi(i, j, k - 1)] + w[wi(i, j, k + 1)] - 6 * w[kdx];
        wNext[kdx] = w[kdx] + alpha * lapW;
      }
    u.set(uNext); v.set(vNext); if (dim === 3) w.set(wNext);
  }

  function computeDivergence() {
    for (var k = 0; k < nz; k++) for (var j = 0; j < ny; j++)
      for (var i = 0; i < nx; i++) {
        var div = (u[ui(i + 1, j, k)] - u[ui(i, j, k)] +
          v[vi(i, j + 1, k)] - v[vi(i, j, k)] +
          (dim === 3 ? w[wi(i, j, k + 1)] - w[wi(i, j, k)] : 0)) / h;
        divergence[ci(i, j, k)] = div;
      }
    return divergence;
  }
  function divergenceStats() {
    computeDivergence();
    var sumSq = 0, maxAbs = 0, sum = 0;
    for (var n = 0; n < cells; n++) {
      var d = divergence[n];
      sumSq += d * d; sum += d;
      if (Math.abs(d) > maxAbs) maxAbs = Math.abs(d);
    }
    return { rms: Math.sqrt(sumSq / cells), maxAbs: maxAbs, mean: sum / cells };
  }

  /* Pressure projection: Jacobi-solve Lap(p) = div(u) with Neumann
   * (zero-gradient) pressure boundaries, then u -= grad(p). Returns
   * divergence RMS before/after so callers/tests can verify the solve. */
  function project(iterations) {
    var iters = clamp(Math.round(num(iterations, params.jacobiIterations)), 1, 512); /* deep-local-104 hang bound, see params */
    enforceBoundary();
    var before = divergenceStats();
    pressure.fill(0);
    var denom = 2 * dim, hSq = h * h;
    /* Jacobi iteration. Note the measured limitation: high-frequency
     * divergence (random field) drops >95% in ~60 iterations, but a
     * smooth low-frequency field on 32x32 drops only ~20% in 100 —
     * Jacobi is a smoother, not a fast Poisson solver. Raise iterations
     * for smooth exhaust flow, or accept residual divergence as a
     * visual approximation (it reads as slight compressibility). */
    for (var iter = 0; iter < iters; iter++) {
      for (var k = 0; k < nz; k++) for (var j = 0; j < ny; j++)
        for (var i = 0; i < nx; i++) {
          var idx = ci(i, j, k);
          var sum = pressure[ci(clampI(i - 1, nx), j, k)] +
            pressure[ci(clampI(i + 1, nx), j, k)] +
            pressure[ci(i, clampI(j - 1, ny), k)] +
            pressure[ci(i, clampI(j + 1, ny), k)] +
            (dim === 3 ? pressure[ci(i, j, clampI(k - 1, nz))] +
              pressure[ci(i, j, clampI(k + 1, nz))] : 0);
          pressureNext[idx] = (sum - hSq * divergence[idx]) / denom;
        }
      pressure.set(pressureNext);
    }
    var i2, j2, k2;
    for (k2 = 0; k2 < nz; k2++) for (j2 = 0; j2 < ny; j2++)
      for (i2 = 0; i2 <= nx; i2++) {
        u[ui(i2, j2, k2)] -= (pressure[ci(clampI(i2, nx), j2, k2)] -
          pressure[ci(clampI(i2 - 1, nx), j2, k2)]) / h;
      }
    for (k2 = 0; k2 < nz; k2++) for (j2 = 0; j2 <= ny; j2++)
      for (i2 = 0; i2 < nx; i2++) {
        v[vi(i2, j2, k2)] -= (pressure[ci(i2, clampI(j2, ny), k2)] -
          pressure[ci(i2, clampI(j2 - 1, ny), k2)]) / h;
      }
    if (dim === 3) for (k2 = 0; k2 <= nz; k2++) for (j2 = 0; j2 < ny; j2++)
      for (i2 = 0; i2 < nx; i2++) {
        w[wi(i2, j2, k2)] -= (pressure[ci(i2, j2, clampI(k2, nz))] -
          pressure[ci(i2, j2, clampI(k2 - 1, nz))]) / h;
      }
    enforceBoundary();
    var after = divergenceStats();
    return {
      iterations: iters,
      divergenceBefore: before, divergenceAfter: after,
      rmsReduction: before.rms > 0 ? 1 - after.rms / before.rms : 0
    };
  }

  /* Smooth compact source: density/temperature added at rate*dt with
   * (1 - r/radius)^2 falloff; velocity faces inside the radius blend
   * toward the target velocity at `strength` 1/s. Centre/radius in
   * world units. This is the exhaust/vent/smoke emitter primitive. */
  function injectSource(source, dt) {
    var s = opts(source);
    var step = Math.max(0, num(dt, num(s.dt, 0)));
    if (step === 0) return;
    var centre = s.center || s.centre || [nx * h / 2, ny * h / 2, nz * h / 2];
    var cx = num(centre[0], 0), cy = num(centre[1], 0), cz = num(centre[2], 0);
    var radius = Math.max(h * 0.5, num(s.radius, 2 * h));
    var densityRate = num(s.densityRate, num(s.density, 0));
    var temperatureRate = num(s.temperatureRate, num(s.temperature, 0));
    var target = s.velocity || null;
    var strength = Math.max(0, num(s.strength, 5));
    function falloff(x, y, z) {
      var dx = x - cx, dy = y - cy, dz = dim === 3 ? z - cz : 0;
      var r = Math.sqrt(dx * dx + dy * dy + dz * dz) / radius;
      return r >= 1 ? 0 : (1 - r) * (1 - r);
    }
    var i, j, k;
    if (densityRate !== 0 || temperatureRate !== 0) {
      for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
        for (i = 0; i < nx; i++) {
          var f = falloff((i + 0.5) * h, (j + 0.5) * h, (k + 0.5) * h);
          if (f === 0) continue;
          var idx = ci(i, j, k);
          density[idx] = Math.max(0, density[idx] + densityRate * step * f);
          temperature[idx] += temperatureRate * step * f;
        }
    }
    if (target) {
      var blend = function (x, y, z) {
        return Math.min(1, strength * step * falloff(x, y, z));
      };
      for (k = 0; k < nz; k++) for (j = 0; j < ny; j++)
        for (i = 0; i <= nx; i++) {
          var bu = blend(i * h, (j + 0.5) * h, (k + 0.5) * h);
          if (bu > 0) u[ui(i, j, k)] += (num(target[0], 0) - u[ui(i, j, k)]) * bu;
        }
      for (k = 0; k < nz; k++) for (j = 0; j <= ny; j++)
        for (i = 0; i < nx; i++) {
          var bv = blend((i + 0.5) * h, j * h, (k + 0.5) * h);
          if (bv > 0) v[vi(i, j, k)] += (num(target[1], 0) - v[vi(i, j, k)]) * bv;
        }
      if (dim === 3) for (k = 0; k <= nz; k++) for (j = 0; j < ny; j++)
        for (i = 0; i < nx; i++) {
          var bw = blend((i + 0.5) * h, (j + 0.5) * h, k * h);
          if (bw > 0) w[wi(i, j, k)] += (num(target[2], 0) - w[wi(i, j, k)]) * bw;
        }
    }
  }

  /* Exhaust emitter: direction + speed set the target velocity; radius
   * is where plumeExpansion()/plumeRadiusAt() feed in (a vacuum plume
   * gets a wide, fast, thin source; a sea-level plume a narrow one). */
  function injectExhaust(source, dt) {
    var s = opts(source);
    var dir = s.direction || [0, -1, 0];
    var len = Math.sqrt(num(dir[0], 0) ** 2 + num(dir[1], 0) ** 2 +
      num(dir[2], 0) ** 2) || 1;
    var speed = num(s.speed, 10);
    injectSource({
      center: s.center || s.centre, radius: s.radius,
      densityRate: num(s.densityRate, 2),
      temperatureRate: num(s.temperatureRate, 3),
      velocity: [num(dir[0], 0) / len * speed, num(dir[1], 0) / len * speed,
        num(dir[2], 0) / len * speed],
      strength: num(s.strength, 8)
    }, dt);
  }

  function totalDensity() {
    var sum = 0;
    for (var n = 0; n < cells; n++) sum += density[n];
    return sum;
  }
  function maxSpeed() {
    var m = 0, n;
    for (n = 0; n < u.length; n++) m = Math.max(m, Math.abs(u[n]));
    for (n = 0; n < v.length; n++) m = Math.max(m, Math.abs(v[n]));
    for (n = 0; n < w.length; n++) m = Math.max(m, Math.abs(w[n]));
    return m;
  }
  function kineticEnergy() {
    var sum = 0, n;
    for (n = 0; n < u.length; n++) sum += u[n] * u[n];
    for (n = 0; n < v.length; n++) sum += v[n] * v[n];
    for (n = 0; n < w.length; n++) sum += w[n] * w[n];
    return 0.5 * sum;
  }

  /* One full step: advect -> forces -> viscosity -> sources -> project.
   * dt is clamped to [0, 0.1] s; callers wanting a larger simulated
   * step should substep (semi-Lagrangian stays stable, accuracy does
   * not). Returns projection/divergence stats for HUDs and tests. */
  function step(dt, stepOptions) {
    var so = opts(stepOptions);
    /* deep-local-104: a negative maxDt made clamp() return the
     * negative bound, so step() advected backwards in time and
     * reported dt<0; maxDt is a ceiling, never below zero. */
    var stepDt = clamp(num(dt, 0), 0, Math.max(0, num(so.maxDt, 0.1)));
    if (stepDt === 0) {
      var idle = divergenceStats();
      return { dt: 0, divergenceBefore: idle, divergenceAfter: idle,
        rmsReduction: 0, maxSpeed: maxSpeed(), totalDensity: totalDensity() };
    }
    advectVelocity(stepDt);
    advectScalars(stepDt);
    applyBuoyancy(stepDt);
    applyVorticityConfinement(stepDt);
    applyViscosity(stepDt);
    /* deep-local-104: sources was any truthy value with a length —
     * a 20k-char string ran 20k full-grid source scans in one
     * step. Real emitters are <=5 (launch) / <=8 (worker slice);
     * cap at 64, non-arrays read as no sources. */
    var sources = Array.isArray(so.sources) ? so.sources
      : (so.source ? [so.source] : []);
    var sourceCount = Math.min(sources.length, 64);
    for (var n = 0; n < sourceCount; n++) injectSource(sources[n], stepDt);
    var proj = project(so.jacobiIterations);
    return {
      dt: stepDt, iterations: proj.iterations,
      divergenceBefore: proj.divergenceBefore,
      divergenceAfter: proj.divergenceAfter,
      rmsReduction: proj.rmsReduction,
      maxSpeed: maxSpeed(), totalDensity: totalDensity()
    };
  }

  function reset() {
    u.fill(0); v.fill(0); w.fill(0);
    density.fill(0); temperature.fill(0);
    pressure.fill(0); divergence.fill(0);
  }

  /* deep-local-90 checkpoint/restore: respawn (worker death, GPU
   * loss, local<->worker handover) used to restart velocity /
   * temperature / pressure from zero and even lost solver
   * density (only the packed display bytes survived). The full
   * state is plain Float32 fields, so it can be checkpointed
   * honestly: snapshotState copies every field (transferable
   * buffers), restoreState validates grid + exact lengths and
   * sanitises non-finite values to 0 (counted, never silently
   * propagated — a NaN field poisons every later step). A grid
   * mismatch restores nothing and says so; callers record the
   * loss instead of faking continuity. Divergence/scratch are
   * derived and recomputed by the next step, not checkpointed. */
  function snapshotState() {
    return {
      nx: nx, ny: ny, nz: nz,
      u: Float32Array.from(u), v: Float32Array.from(v),
      w: Float32Array.from(w),
      density: Float32Array.from(density),
      temperature: Float32Array.from(temperature),
      pressure: Float32Array.from(pressure)
    };
  }
  function restoreState(state) {
    var s = opts(state);
    if (s.nx !== nx || s.ny !== ny || s.nz !== nz) {
      return { restored: false, reason: 'grid-mismatch', sanitized: 0 };
    }
    var fields = [['u', u], ['v', v], ['w', w], ['density', density],
      ['temperature', temperature], ['pressure', pressure]];
    for (var f = 0; f < fields.length; f++) {
      var src = s[fields[f][0]];
      if (!src || src.length !== fields[f][1].length) {
        return { restored: false, reason: 'field-length-' + fields[f][0], sanitized: 0 };
      }
    }
    var sanitized = 0;
    for (var g = 0; g < fields.length; g++) {
      var from = s[fields[g][0]], to = fields[g][1];
      for (var n = 0; n < to.length; n++) {
        var val = Number(from[n]);
        if (Number.isFinite(val)) to[n] = val;
        else { to[n] = 0; sanitized++; }
      }
    }
    divergence.fill(0);
    return { restored: true, reason: 'checkpoint', sanitized: sanitized };
  }

  return {
    nx: nx, ny: ny, nz: nz, dimension: dim, cellSize: h, boundary: boundary,
    params: params,
    u: u, v: v, w: w, density: density, temperature: temperature,
    pressure: pressure, divergence: divergence,
    cellIndex: ci, uIndex: ui, vIndex: vi, wIndex: wi,
    sampleVelocity: sampleVelocity,
    sampleDensity: sampleDensity, sampleTemperature: sampleTemperature,
    setVelocityField: setVelocityField,
    setDensityField: function (fn) { setScalarField(density, fn); },
    setTemperatureField: function (fn) { setScalarField(temperature, fn); },
    advectVelocity: advectVelocity, advectScalars: advectScalars,
    applyBuoyancy: applyBuoyancy,
    applyVorticityConfinement: applyVorticityConfinement,
    applyViscosity: applyViscosity,
    computeDivergence: computeDivergence, divergenceStats: divergenceStats,
    project: project, injectSource: injectSource,
    injectExhaust: injectExhaust, step: step, reset: reset,
    snapshotState: snapshotState, restoreState: restoreState,
    totalDensity: totalDensity, maxSpeed: maxSpeed,
    kineticEnergy: kineticEnergy,
    /* Self-shadowing against this solver's density grid. */
    opticalDepthToLight: function (point, lightDir, shadowOptions) {
      var so = opts(shadowOptions);
      return opticalDepthAlongRay({
        density: density, nx: nx, ny: ny, nz: nz, cellSize: h,
        origin: point, direction: lightDir,
        extinction: so.extinction, maxDistance: so.maxDistance
      });
    },
    lightTransmittanceAt: function (point, lightDir, shadowOptions) {
      return Math.exp(-this.opticalDepthToLight(point, lightDir, shadowOptions));
    }
  };
}

/* deep-local-105: byte estimators returned Infinity for absurd
 * finite dimensions (1e308^3 cells), which poisons budget
 * comparisons and serialises as null. Saturate at
 * Number.MAX_SAFE_INTEGER: still larger than any real budget
 * (admission semantics unchanged), always finite. Every sane
 * size is bit-identical. */
function saturateBytes(v) {
  return v > Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : v;
}

/* CPU memory actually allocated by createFluidSolver (Float32 fields:
 * 3 face fields + their advection scratch, 14 cell fields). */
function solverMemoryBytes(nx, ny, nz) {
  nx = Math.max(1, Math.round(num(nx, 32)));
  ny = Math.max(1, Math.round(num(ny, nx)));
  nz = Math.max(1, Math.round(num(nz, 1)));
  var cells = nx * ny * nz;
  var faces = (nx + 1) * ny * nz + nx * (ny + 1) * nz +
    (nz > 1 ? nx * ny * (nz + 1) : 0);
  /* density, temperature, pressure, divergence, densityNext,
   * temperatureNext, pressureNext, uc, vc, wc, curlX, curlY, curlZ,
   * forceX, forceY, forceZ */
  var cellFields = 16;
  return saturateBytes((2 * faces + cellFields * cells) * 4);
}

/* ======================================================================
 * Exhaust plume expansion, shock diamonds, deluge steam
 * ======================================================================
 * Consistent with universe-env.js plumeExpansion() regime bands
 * (optimal 0.87..1.15 pressure ratio, Summerfield separation risk below
 * 0.4), but computed from compressible-flow relations instead of a log
 * fit: the plume expands/contracts isentropically until its pressure
 * matches ambient, the boundary turning angle is the Prandtl-Meyer
 * difference, and the expansion ratio is the area-Mach ratio. Defaults
 * are a generic sea-level-ish nozzle (exit pressure 0.7 atm, exit Mach
 * 3, gamma 1.22 for hot exhaust) — parameters, not a vehicle claim.
 */
var STANDARD_PRESSURE_PA = 101325;

function ambientPressurePa(altitudeM) {
  /* ISA: troposphere lapse rate to 11 km, isothermal above. Same model
   * as universe-env.js standardAtmospherePressurePa (duplicated small;
   * coordinator may dedupe). Never returns exactly 0 at finite altitude;
   * pass ambientPressurePa: 0 explicitly for vacuum. */
  var alt = Math.max(0, num(altitudeM, 0));
  if (alt <= 11000) {
    var tempK = 288.15 - 0.0065 * alt;
    return STANDARD_PRESSURE_PA * Math.pow(tempK / 288.15, 5.25588);
  }
  var p11 = STANDARD_PRESSURE_PA * Math.pow(216.65 / 288.15, 5.25588);
  return p11 * Math.exp(-9.80665 * (alt - 11000) / (287.05 * 216.65));
}

/* Prandtl-Meyer function nu(M) in degrees; nu(1) = 0, rising to
 * nuMax = 90*(sqrt((gamma+1)/(gamma-1)) - 1) as M -> infinity. */
function prandtlMeyerDeg(mach, gamma) {
  var g = clamp(num(gamma, 1.22), 1.01, 1.67);
  var m = Math.max(1, num(mach, 1));
  var term = Math.sqrt((g + 1) / (g - 1)) *
    Math.atan(Math.sqrt((g - 1) / (g + 1) * (m * m - 1))) -
    Math.atan(Math.sqrt(m * m - 1));
  return term * R2D;
}
/* Isentropic area ratio A/A* at a Mach number (>= 1). */
function areaMachRatio(mach, gamma) {
  var g = clamp(num(gamma, 1.22), 1.01, 1.67);
  var m = Math.max(1, num(mach, 1));
  var bracket = (2 / (g + 1)) * (1 + (g - 1) / 2 * m * m);
  return Math.pow(bracket, (g + 1) / (2 * (g - 1))) / m;
}

var PLUME_CAPS = { halfAngleDeg: 80, expansionRatio: 1000, expandedMach: 20 };

function plumeExpansion(options) {
  var o = opts(options);
  var gamma = clamp(num(o.gamma, 1.22), 1.05, 1.67);
  var exitMach = Math.max(1, num(o.exitMach, 3));
  var exitDiameterM = Math.max(0, num(o.exitDiameterM, 1));
  var exitHalfAngleDeg = clamp(num(o.exitHalfAngleDeg, 12), 0, 60);
  var exitPressurePa = Math.max(0,
    num(o.exitPressurePa, 0.7 * STANDARD_PRESSURE_PA));
  var ambientPa = o.ambientPressurePa !== undefined
    ? Math.max(0, num(o.ambientPressurePa, STANDARD_PRESSURE_PA))
    : ambientPressurePa(num(o.altitudeM, 0));

  /* Chamber (stagnation) pressure implied by the exit state. */
  var p0OverPe = Math.pow(1 + (gamma - 1) / 2 * exitMach * exitMach,
    gamma / (gamma - 1));

  var ratio, regime, expandedMach, turningDeg;
  if (ambientPa <= 0) {
    ratio = Infinity;
    regime = 'vacuum-expanded';
    expandedMach = PLUME_CAPS.expandedMach;
    turningDeg = prandtlMeyerDeg(expandedMach, gamma) -
      prandtlMeyerDeg(exitMach, gamma);
  } else {
    ratio = exitPressurePa / ambientPa;
    if (ratio > 1.15) regime = 'underexpanded';
    else if (ratio < 0.87) regime = 'overexpanded';
    else regime = 'optimally-expanded';
    /* Mach after isentropic expansion/compression to ambient pressure:
     * p0/pa = (p0/pe) * (pe/pa). Clamped to >= 1 (ambient above chamber
     * pressure would choke the nozzle entirely; report M = 1). */
    var p0OverPa = p0OverPe * ratio;
    expandedMach = Math.sqrt(Math.max(0,
      2 / (gamma - 1) * (Math.pow(p0OverPa, (gamma - 1) / gamma) - 1)));
    expandedMach = clamp(expandedMach, 1, PLUME_CAPS.expandedMach);
    turningDeg = prandtlMeyerDeg(expandedMach, gamma) -
      prandtlMeyerDeg(exitMach, gamma);
  }

  var halfAngleDeg = clamp(exitHalfAngleDeg + turningDeg, 2,
    PLUME_CAPS.halfAngleDeg);
  var expansionRatioRaw = areaMachRatio(expandedMach, gamma) /
    areaMachRatio(exitMach, gamma);
  var expansionRatio = Math.min(expansionRatioRaw, PLUME_CAPS.expansionRatio);
  var diameterRatio = Math.sqrt(expansionRatio);
  /* Shock strength grows with |log10(ratio)| but fades as ambient
   * pressure vanishes — there is nothing left to shock against, and
   * vacuum has no diamonds. The fade factor pa/(pa + 0.001*pe) is a
   * calibrated visual blend, not a shock-polar result. */
  var shockStrength = ambientPa <= 0 || regime === 'optimally-expanded'
    ? 0 : clamp01(Math.abs(Math.log10(Math.max(ratio, 1e-6)))) *
      (ambientPa / (ambientPa + 0.001 * exitPressurePa));
  var spacing = shockCellSpacingM(exitDiameterM * diameterRatio,
    expandedMach, o.shockCellCoefficient);

  return {
    regime: regime,
    pressureRatio: ratio,
    exitPressurePa: exitPressurePa,
    ambientPressurePa: ambientPa,
    exitMach: exitMach,
    expandedMach: expandedMach,
    gamma: gamma,
    turningAngleDeg: turningDeg,
    expansionHalfAngleDeg: halfAngleDeg,
    /* Area of the pressure-matched plume / nozzle exit area. < 1 when
     * overexpanded (plume pinched), capped at 1000 toward vacuum. */
    expansionRatio: expansionRatio,
    expansionRatioUncapped: ambientPa <= 0 ? Infinity : expansionRatioRaw,
    diameterRatio: diameterRatio,
    plumeDiameterM: exitDiameterM * diameterRatio,
    exitDiameterM: exitDiameterM,
    shockDiamonds: shockStrength > 0.02,
    shockDiamondStrength: shockStrength,
    shockDiamondSpacingM: shockStrength > 0.02 ? spacing : null,
    separationRisk: ambientPa > 0 && ratio < 0.4
  };
}

/* Empirical shock-cell (diamond) spacing: L = C * D_jet * sqrt(M_jet^2-1)
 * with C ~ 1.1 (order-unity fits in the jet-noise literature put C in
 * roughly 1.0-1.3 depending on definition of D_jet; adjustable). This
 * is an estimate for placing diamond visuals, not a shock solve. */
function shockCellSpacingM(jetDiameterM, jetMach, coefficient) {
  var c = Math.max(0, num(coefficient, 1.1)); /* deep-local-104: negative coefficient gave negative spacing */
  /* Empirical fit range is roughly Mach 1.5-6; clamp rather than
   * extrapolate the sqrt(M^2-1) growth into near-vacuum Mach numbers. */
  var m = clamp(num(jetMach, 1), 1, 6);
  return c * Math.max(0, num(jetDiameterM, 0)) * Math.sqrt(m * m - 1);
}
function shockDiamondSpacing(options) {
  var plume = plumeExpansion(options);
  return {
    present: plume.shockDiamonds,
    spacingM: plume.shockDiamondSpacingM,
    strength: plume.shockDiamondStrength,
    regime: plume.regime,
    jetDiameterM: plume.plumeDiameterM,
    jetMach: plume.expandedMach
  };
}
/* Plume boundary radius at a downstream distance (cone from the exit). */
function plumeRadiusAt(plumeOrOptions, distanceM) {
  var plume = plumeOrOptions && plumeOrOptions.expansionHalfAngleDeg !== undefined
    ? plumeOrOptions : plumeExpansion(plumeOrOptions);
  /* deep-local-104: a caller-built plume record with NaN angle
   * returned NaN radius and >90 deg a negative radius; real
   * plumeExpansion records carry angle 2..80 and diameter >=0,
   * bit-identical under these guards. */
  var exitRadius = Math.max(0, num(plume.exitDiameterM, 0)) / 2;
  return exitRadius +
    Math.tan(clamp(num(plume.expansionHalfAngleDeg, 0), 0, PLUME_CAPS.halfAngleDeg) * D2R) *
    Math.max(0, num(distanceM, 0));
}

/* Deluge steam generation rate (kg/s) from an energy balance.
 * Heat reaching the water: either heatToWaterW directly, or
 * fractionHeatToWater * exhaust kinetic power (0.5*mdot*ve^2, with
 * mdot/ve/thrust inter-derivable). Boiling 1 kg from waterTempC takes
 * cp*(100-T) + L_v (2.59188 MJ/kg from 20 C). Steam rate is the lesser
 * of the water supply and what the heat can boil. Same enthalpy model
 * as universe-env.js steamDelugeEstimate, as a rate. */
function delugeSteamRate(options) {
  var o = opts(options);
  var waterFlowKgS = Math.max(0, num(o.waterFlowKgS, 0));
  var waterTempC = clamp(num(o.waterTempC, 20), 0, 100);
  var enthalpyPerKgJ = 4186 * (100 - waterTempC) + 2.257e6;
  var heatToWaterW;
  if (o.heatToWaterW !== undefined) {
    heatToWaterW = Math.max(0, num(o.heatToWaterW, 0));
  } else {
    var mdot = Math.max(0, num(o.exhaustMassFlowKgS, 0));
    var ve = Math.max(0, num(o.exhaustVelocityMs, 0));
    var thrust = Math.max(0, num(o.thrustN, 0));
    if (mdot > 0 && ve === 0 && thrust > 0) ve = thrust / mdot;
    if (ve > 0 && mdot === 0 && thrust > 0) mdot = thrust / ve;
    var exhaustPowerW = 0.5 * mdot * ve * ve;
    heatToWaterW = clamp01(num(o.fractionHeatToWater, 0.1)) * exhaustPowerW;
  }
  heatToWaterW *= clamp01(num(o.efficiency, 1));
  var boilableKgS = heatToWaterW / enthalpyPerKgJ;
  var steamKgS = Math.min(waterFlowKgS, boilableKgS);
  return {
    steamKgS: steamKgS,
    waterFlowKgS: waterFlowKgS,
    unboiledWaterKgS: waterFlowKgS - steamKgS,
    heatToWaterW: heatToWaterW,
    enthalpyPerKgJ: enthalpyPerKgJ,
    /* Steam volume rate at 100 C / 1 atm (specific volume 1.673 m3/kg). */
    steamVolumeRateM3S: steamKgS * 1.673,
    limitingFactor: steamKgS === 0 ? 'none'
      : (boilableKgS <= waterFlowKgS ? 'heat' : 'water')
  };
}

/* ======================================================================
 * Self-shadowing: optical depth along a ray through a density grid
 * ======================================================================
 * tau = integral of extinction * density along the ray (Beer-Lambert);
 * transmittance = exp(-tau). The ray is clipped to the grid box
 * [0, nx*h] x [0, ny*h] x [0, nz*h] and marched in equal segments with
 * trilinear density samples at segment midpoints, so a uniform density
 * reproduces tau = extinction * density * pathLength exactly.
 */
function opticalDepthAlongRay(options) {
  var o = opts(options);
  var density = o.density;
  if (!density || !density.length) return 0;
  var nx = Math.max(1, Math.round(num(o.nx, 1)));
  var ny = Math.max(1, Math.round(num(o.ny, nx)));
  var nz = Math.max(1, Math.round(num(o.nz, 1)));
  /* deep-local-104: grid dims larger than the density field
   * sampled past its end (undefined -> tau NaN -> transmittance
   * NaN brightness poison). A mismatched grid is unknown: no
   * shadowing claimed, never NaN. */
  if (nx * ny * nz > density.length) return 0;
  var h = Math.max(1e-6, num(o.cellSize, 1));
  var extinction = Math.max(0, num(o.extinction, 1));
  var origin = o.origin || [0, 0, 0];
  var dir = o.direction || [0, 1, 0];
  var ox = num(origin[0], 0), oy = num(origin[1], 0), oz = num(origin[2], 0);
  var dx = num(dir[0], 0), dy = num(dir[1], 0), dz = num(dir[2], 0);
  var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len === 0 || extinction === 0) return 0;
  dx /= len; dy /= len; dz /= len;
  var maxDistance = num(o.maxDistance, Infinity);

  /* Slab intersection with the grid box. */
  var tEnter = 0, tExit = maxDistance;
  var axes = [
    [ox, dx, nx * h], [oy, dy, ny * h], [oz, dz, nz * h]
  ];
  for (var a = 0; a < 3; a++) {
    var start = axes[a][0], d = axes[a][1], extent = axes[a][2];
    if (Math.abs(d) < 1e-12) {
      if (start < 0 || start > extent) return 0;
    } else {
      var t1 = (0 - start) / d, t2 = (extent - start) / d;
      tEnter = Math.max(tEnter, Math.min(t1, t2));
      tExit = Math.min(tExit, Math.max(t1, t2));
    }
  }
  if (!(tExit > tEnter)) return 0;

  var pathLength = tExit - tEnter;
  var steps = clamp(Math.ceil(pathLength / (h * 0.5)), 1, 512);
  var ds = pathLength / steps;
  var tau = 0;
  for (var s = 0; s < steps; s++) {
    var t = tEnter + (s + 0.5) * ds;
    var px = (ox + dx * t) / h - 0.5;
    var py = (oy + dy * t) / h - 0.5;
    var pz = (oz + dz * t) / h - 0.5;
    tau += extinction * sampleDensityGrid(density, nx, ny, nz, px, py, pz) * ds;
  }
  return tau;
}
function sampleDensityGrid(field, nx, ny, nz, x, y, z) {
  x = clamp(x, 0, nx - 1); y = clamp(y, 0, ny - 1); z = clamp(z, 0, nz - 1);
  var x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
  var x1 = Math.min(x0 + 1, nx - 1), y1 = Math.min(y0 + 1, ny - 1),
      z1 = Math.min(z0 + 1, nz - 1);
  var fx = x - x0, fy = y - y0, fz = z - z0;
  function at(i, j, k) { return field[i + nx * (j + ny * k)]; }
  var c00 = at(x0, y0, z0) * (1 - fx) + at(x1, y0, z0) * fx;
  var c10 = at(x0, y1, z0) * (1 - fx) + at(x1, y1, z0) * fx;
  var c01 = at(x0, y0, z1) * (1 - fx) + at(x1, y0, z1) * fx;
  var c11 = at(x0, y1, z1) * (1 - fx) + at(x1, y1, z1) * fx;
  var sampled = (c00 * (1 - fy) + c10 * fy) * (1 - fz) +
         (c01 * (1 - fy) + c11 * fy) * fz;
  /* deep-local-104: NaN density gave tau NaN; negative density
   * gave tau<0 and transmittance ~5e8 (brightness explosion).
   * Density is a physical quantity: finite and >=0, else 0. */
  return Number.isFinite(sampled) ? Math.max(0, sampled) : 0;
}
function lightTransmittance(options) {
  return Math.exp(-opticalDepthAlongRay(options));
}

/* ======================================================================
 * GPU shaders: WGSL compute (WebGPU) + WebGL2 ray-march fallback
 * ======================================================================
 * These are source strings only. Nothing here compiles a shader: under
 * Node they are validated structurally by tests (balanced braces,
 * entry points, bindings); actual compilation is browser deep-QA.
 *
 * WGSL data layout (collocated, unlike the CPU MAC grid — see header):
 *   vel:  array<vec4f>  xyz = velocity, w unused
 *   scal: array<vec4f>  x = density, y = temperature, zw unused
 *   pressure / divergence: array<f32>
 *   params uniform: 6 x vec4f = 96 bytes
 *     dims       = (nx, ny, nz, dt)
 *     misc       = (cellSize, buoyancy, confinement, densityDissipation)
 *     misc2      = (ambientTemperature, smokeWeight,
 *                   temperatureDissipation, time)
 *     source     = (centre xyz in cell coords, radius in cells)
 *     sourceVel  = (target velocity xyz, densityRate)
 *     sourceMisc = (temperatureRate, sourceStrength, 0, 0)
 * Bindings (group 0): 0 velIn, 1 velOut, 2 scalIn, 3 scalOut,
 *   4 pressureIn, 5 pressureOut, 6 divergence, 7 params.
 * Pass order per step (swap ping-pong buffers where noted):
 *   advect -> swap vel+scal -> applyForces -> swap vel ->
 *   computeDivergence -> jacobiPressure x N (swap pressure each) ->
 *   projectVelocity -> swap vel.
 * With layout:'auto' each pipeline's bind-group layout contains only
 * the bindings its entry point uses; build one bind group per pass.
 */
var FLUID_WGSL = [
'struct Params {',
'  dims: vec4f,',
'  misc: vec4f,',
'  misc2: vec4f,',
'  source: vec4f,',
'  sourceVel: vec4f,',
'  sourceMisc: vec4f,',
'};',
'@group(0) @binding(0) var<storage, read> velIn: array<vec4f>;',
'@group(0) @binding(1) var<storage, read_write> velOut: array<vec4f>;',
'@group(0) @binding(2) var<storage, read> scalIn: array<vec4f>;',
'@group(0) @binding(3) var<storage, read_write> scalOut: array<vec4f>;',
'@group(0) @binding(4) var<storage, read> pressureIn: array<f32>;',
'@group(0) @binding(5) var<storage, read_write> pressureOut: array<f32>;',
'@group(0) @binding(6) var<storage, read_write> divergenceBuf: array<f32>;',
'@group(0) @binding(7) var<uniform> params: Params;',
'',
'fn gridDims() -> vec3i {',
'  return vec3i(i32(params.dims.x), i32(params.dims.y), i32(params.dims.z));',
'}',
'fn cellIndex(cell: vec3i) -> u32 {',
'  let dims = gridDims();',
'  let c = clamp(cell, vec3i(0), dims - vec3i(1));',
'  return u32(c.x + dims.x * (c.y + dims.y * c.z));',
'}',
'fn velAt(cell: vec3i) -> vec4f { return velIn[cellIndex(cell)]; }',
'fn scalAt(cell: vec3i) -> vec4f { return scalIn[cellIndex(cell)]; }',
'',
'// Trilinear sample in cell coordinates (cell centres at i + 0.5).',
'fn sampleVel(pos: vec3f) -> vec4f {',
'  let dims = gridDims();',
'  let g = clamp(pos - vec3f(0.5), vec3f(0.0), vec3f(dims) - vec3f(1.0));',
'  let base = vec3i(floor(g));',
'  let frac = fract(g);',
'  var acc = vec4f(0.0);',
'  for (var dz = 0; dz < 2; dz++) {',
'    for (var dy = 0; dy < 2; dy++) {',
'      for (var dx = 0; dx < 2; dx++) {',
'        let off = vec3i(dx, dy, dz);',
'        let wgt = mix(vec3f(1.0) - frac, frac, vec3f(off));',
'        acc += velAt(base + off) * (wgt.x * wgt.y * wgt.z);',
'      }',
'    }',
'  }',
'  return acc;',
'}',
'fn sampleScal(pos: vec3f) -> vec4f {',
'  let dims = gridDims();',
'  let g = clamp(pos - vec3f(0.5), vec3f(0.0), vec3f(dims) - vec3f(1.0));',
'  let base = vec3i(floor(g));',
'  let frac = fract(g);',
'  var acc = vec4f(0.0);',
'  for (var dz = 0; dz < 2; dz++) {',
'    for (var dy = 0; dy < 2; dy++) {',
'      for (var dx = 0; dx < 2; dx++) {',
'        let off = vec3i(dx, dy, dz);',
'        let wgt = mix(vec3f(1.0) - frac, frac, vec3f(off));',
'        acc += scalAt(base + off) * (wgt.x * wgt.y * wgt.z);',
'      }',
'    }',
'  }',
'  return acc;',
'}',
'fn curlAt(cell: vec3i) -> vec3f {',
'  let h = params.misc.x;',
'  let dvdx = (velAt(cell + vec3i(1, 0, 0)).y - velAt(cell - vec3i(1, 0, 0)).y) / (2.0 * h);',
'  let dudy = (velAt(cell + vec3i(0, 1, 0)).x - velAt(cell - vec3i(0, 1, 0)).x) / (2.0 * h);',
'  let dudz = (velAt(cell + vec3i(0, 0, 1)).x - velAt(cell - vec3i(0, 0, 1)).x) / (2.0 * h);',
'  let dwdx = (velAt(cell + vec3i(1, 0, 0)).z - velAt(cell - vec3i(1, 0, 0)).z) / (2.0 * h);',
'  let dvdz = (velAt(cell + vec3i(0, 0, 1)).y - velAt(cell - vec3i(0, 0, 1)).y) / (2.0 * h);',
'  let dwdy = (velAt(cell + vec3i(0, 1, 0)).z - velAt(cell - vec3i(0, 1, 0)).z) / (2.0 * h);',
'  return vec3f(dwdy - dvdz, dudz - dwdx, dvdx - dudy);',
'}',
'',
'// Semi-Lagrangian advection of velocity + scalars; source density and',
'// temperature are injected here (Gaussian falloff around the source).',
'@compute @workgroup_size(4, 4, 4)',
'fn advect(@builtin(global_invocation_id) id: vec3u) {',
'  let dims = gridDims();',
'  if (any(id >= vec3u(dims))) { return; }',
'  let cell = vec3i(id);',
'  let idx = cellIndex(cell);',
'  let dt = params.dims.w;',
'  let h = params.misc.x;',
'  let pos = vec3f(cell) + vec3f(0.5);',
'  let vel = velIn[idx].xyz;',
'  let back = pos - vel * dt / h;',
'  velOut[idx] = vec4f(sampleVel(back).xyz, 0.0);',
'  var scal = sampleScal(back);',
'  scal.x = max(0.0, scal.x) * exp(-params.misc.w * dt);',
'  scal.y = scal.y * exp(-params.misc2.z * dt);',
'  let offset = pos - params.source.xyz;',
'  let radius = max(params.source.w, 0.5);',
'  let falloff = exp(-dot(offset, offset) / (radius * radius));',
'  scal.x += params.sourceVel.w * dt * falloff;',
'  scal.y += params.sourceMisc.x * dt * falloff;',
'  scalOut[idx] = vec4f(max(scal.x, 0.0), scal.y, 0.0, 0.0);',
'}',
'',
'// Buoyancy, vorticity confinement, source velocity blend, speed clamp,',
'// no-through boundaries. Reads advected scalars for buoyancy.',
'@compute @workgroup_size(4, 4, 4)',
'fn applyForces(@builtin(global_invocation_id) id: vec3u) {',
'  let dims = gridDims();',
'  if (any(id >= vec3u(dims))) { return; }',
'  let cell = vec3i(id);',
'  let idx = cellIndex(cell);',
'  let dt = params.dims.w;',
'  let h = params.misc.x;',
'  var vel = velIn[idx].xyz;',
'  let scal = scalIn[idx];',
'  vel.y += dt * (params.misc.y * (scal.y - params.misc2.x) - params.misc2.y * scal.x);',
'  if (params.misc.z != 0.0) {',
'    let omega = curlAt(cell);',
'    let gradMag = vec3f(',
'      length(curlAt(cell + vec3i(1, 0, 0))) - length(curlAt(cell - vec3i(1, 0, 0))),',
'      length(curlAt(cell + vec3i(0, 1, 0))) - length(curlAt(cell - vec3i(0, 1, 0))),',
'      length(curlAt(cell + vec3i(0, 0, 1))) - length(curlAt(cell - vec3i(0, 0, 1)))) / (2.0 * h);',
'    let gradLen = length(gradMag);',
'    if (gradLen > 1e-6) {',
'      vel += dt * params.misc.z * h * cross(gradMag / gradLen, omega);',
'    }',
'  }',
'  let pos = vec3f(cell) + vec3f(0.5);',
'  let offset = pos - params.source.xyz;',
'  let radius = max(params.source.w, 0.5);',
'  let falloff = exp(-dot(offset, offset) / (radius * radius));',
'  let blend = min(1.0, params.sourceMisc.y * dt * falloff);',
'  vel = mix(vel, params.sourceVel.xyz, blend);',
'  vel = clamp(vel, vec3f(-60.0), vec3f(60.0));',
'  if (cell.x == 0 || cell.x == dims.x - 1) { vel.x = 0.0; }',
'  if (cell.y == 0 || cell.y == dims.y - 1) { vel.y = 0.0; }',
'  if (cell.z == 0 || cell.z == dims.z - 1) { vel.z = 0.0; }',
'  velOut[idx] = vec4f(vel, 0.0);',
'}',
'',
'@compute @workgroup_size(4, 4, 4)',
'fn computeDivergence(@builtin(global_invocation_id) id: vec3u) {',
'  let dims = gridDims();',
'  if (any(id >= vec3u(dims))) { return; }',
'  let cell = vec3i(id);',
'  let h = params.misc.x;',
'  let dudx = velAt(cell + vec3i(1, 0, 0)).x - velAt(cell - vec3i(1, 0, 0)).x;',
'  let dvdy = velAt(cell + vec3i(0, 1, 0)).y - velAt(cell - vec3i(0, 1, 0)).y;',
'  let dwdz = velAt(cell + vec3i(0, 0, 1)).z - velAt(cell - vec3i(0, 0, 1)).z;',
'  divergenceBuf[cellIndex(cell)] = (dudx + dvdy + dwdz) / (2.0 * h);',
'}',
'',
'// One Jacobi iteration of Lap(p) = divergence, Neumann boundaries',
'// (clamped neighbour indices). Dispatch N times, swapping pressure.',
'@compute @workgroup_size(4, 4, 4)',
'fn jacobiPressure(@builtin(global_invocation_id) id: vec3u) {',
'  let dims = gridDims();',
'  if (any(id >= vec3u(dims))) { return; }',
'  let cell = vec3i(id);',
'  let h = params.misc.x;',
'  let neighbourSum =',
'    pressureIn[cellIndex(cell + vec3i(1, 0, 0))] +',
'    pressureIn[cellIndex(cell - vec3i(1, 0, 0))] +',
'    pressureIn[cellIndex(cell + vec3i(0, 1, 0))] +',
'    pressureIn[cellIndex(cell - vec3i(0, 1, 0))] +',
'    pressureIn[cellIndex(cell + vec3i(0, 0, 1))] +',
'    pressureIn[cellIndex(cell - vec3i(0, 0, 1))];',
'  pressureOut[cellIndex(cell)] =',
'    (neighbourSum - h * h * divergenceBuf[cellIndex(cell)]) / 6.0;',
'}',
'',
'@compute @workgroup_size(4, 4, 4)',
'fn projectVelocity(@builtin(global_invocation_id) id: vec3u) {',
'  let dims = gridDims();',
'  if (any(id >= vec3u(dims))) { return; }',
'  let cell = vec3i(id);',
'  let h = params.misc.x;',
'  let gradP = vec3f(',
'    pressureIn[cellIndex(cell + vec3i(1, 0, 0))] - pressureIn[cellIndex(cell - vec3i(1, 0, 0))],',
'    pressureIn[cellIndex(cell + vec3i(0, 1, 0))] - pressureIn[cellIndex(cell - vec3i(0, 1, 0))],',
'    pressureIn[cellIndex(cell + vec3i(0, 0, 1))] - pressureIn[cellIndex(cell - vec3i(0, 0, 1))]) / (2.0 * h);',
'  var vel = velIn[cellIndex(cell)].xyz - gradP;',
'  if (cell.x == 0 || cell.x == dims.x - 1) { vel.x = 0.0; }',
'  if (cell.y == 0 || cell.y == dims.y - 1) { vel.y = 0.0; }',
'  if (cell.z == 0 || cell.z == dims.z - 1) { vel.z = 0.0; }',
'  velOut[cellIndex(cell)] = vec4f(vel, 0.0);',
'}'
].join('\n');

/* WebGL2 fallback: raw GLSL ES 3.00 (not THREE ShaderMaterial syntax —
 * THREE injects its own attributes/uniforms and would collide; adapt
 * the fragment body if embedding in THREE). The volume is the unit
 * cube [0,1]^3, density in the R channel of a sampler3D, output is
 * premultiplied RGBA. Self-shadowing: 4-step light march per sample. */
var FLUID_GL_VERTEX = [
'#version 300 es',
'layout(location = 0) in vec3 position;',
'uniform mat4 uModelViewProjection;',
'out vec3 vLocal;',
'void main() {',
'  vLocal = position + vec3(0.5);',
'  gl_Position = uModelViewProjection * vec4(position, 1.0);',
'}'
].join('\n');

var FLUID_GL_FRAGMENT = [
'#version 300 es',
'precision highp float;',
'precision highp sampler3D;',
'in vec3 vLocal;',
'out vec4 fragColor;',
'uniform sampler3D uVolume;',
'uniform vec3 uEyeLocal;',
'uniform vec3 uLightDir;',
'uniform vec3 uSmokeColor;',
'uniform vec3 uSunColor;',
'uniform float uExtinction;',
'uniform float uDensityScale;',
'uniform int uSteps;',
'const int MAX_STEPS = 96;',
'const int LIGHT_STEPS = 4;',
'void main() {',
'  vec3 rayDir = normalize(vLocal - uEyeLocal);',
'  vec3 safeDir = mix(rayDir, vec3(0.00001), lessThan(abs(rayDir), vec3(0.00001)));',
'  vec3 invDir = 1.0 / safeDir;',
'  vec3 tA = -uEyeLocal * invDir;',
'  vec3 tB = (vec3(1.0) - uEyeLocal) * invDir;',
'  vec3 tMin = min(tA, tB);',
'  vec3 tMax = max(tA, tB);',
'  float tEnter = max(0.0, max(tMin.x, max(tMin.y, tMin.z)));',
'  float tExit = min(tMax.x, min(tMax.y, tMax.z));',
'  if (tExit <= tEnter) { discard; }',
'  int steps = clamp(uSteps, 1, MAX_STEPS);',
'  float ds = (tExit - tEnter) / float(steps);',
'  vec4 acc = vec4(0.0);',
'  for (int i = 0; i < MAX_STEPS; i++) {',
'    if (i >= steps) { break; }',
'    vec3 pos = uEyeLocal + rayDir * (tEnter + (float(i) + 0.5) * ds);',
'    float dens = texture(uVolume, pos).r * uDensityScale;',
'    if (dens > 0.001) {',
'      float tau = 0.0;',
'      for (int j = 0; j < LIGHT_STEPS; j++) {',
'        vec3 lightPos = pos + uLightDir * (float(j) + 0.5) * 0.05;',
'        if (all(greaterThanEqual(lightPos, vec3(0.0))) &&',
'            all(lessThanEqual(lightPos, vec3(1.0)))) {',
'          tau += texture(uVolume, lightPos).r * uDensityScale * 0.05;',
'        }',
'      }',
'      float lit = exp(-tau * uExtinction);',
'      vec3 shaded = uSmokeColor * (0.35 + 0.65 * lit) + uSunColor * lit * 0.25;',
'      float alpha = 1.0 - exp(-dens * ds * uExtinction);',
'      acc.rgb += (1.0 - acc.a) * alpha * shaded;',
'      acc.a += (1.0 - acc.a) * alpha;',
'      if (acc.a > 0.985) { break; }',
'    }',
'  }',
'  if (acc.a < 0.004) { discard; }',
'  fragColor = acc;',
'}'
].join('\n');

var FLUID_SHADER_META = {
  wgslEntryPoints: ['advect', 'applyForces', 'computeDivergence',
    'jacobiPressure', 'projectVelocity'],
  wgslBindings: [
    { binding: 0, name: 'velIn', type: 'storage-read' },
    { binding: 1, name: 'velOut', type: 'storage-read-write' },
    { binding: 2, name: 'scalIn', type: 'storage-read' },
    { binding: 3, name: 'scalOut', type: 'storage-read-write' },
    { binding: 4, name: 'pressureIn', type: 'storage-read' },
    { binding: 5, name: 'pressureOut', type: 'storage-read-write' },
    { binding: 6, name: 'divergenceBuf', type: 'storage-read-write' },
    { binding: 7, name: 'params', type: 'uniform', bytes: 96 }
  ],
  wgslPassOrder: ['advect', 'applyForces', 'computeDivergence',
    'jacobiPressure', 'projectVelocity'],
  glUniforms: ['uModelViewProjection', 'uVolume', 'uEyeLocal', 'uLightDir',
    'uSmokeColor', 'uSunColor', 'uExtinction', 'uDensityScale', 'uSteps'],
  note: 'Shader compile is browser-only; Node validates structure only.'
};
/* deep-local-104: exported meta was mutable shared state. */
Object.keys(FLUID_SHADER_META).forEach(function (k) {
  var v = FLUID_SHADER_META[k];
  if (Array.isArray(v)) {
    v.forEach(function (e) { if (e && typeof e === 'object') Object.freeze(e); });
    Object.freeze(v);
  }
});
Object.freeze(FLUID_SHADER_META);

/* Pure capability selector. Signals are booleans the caller probed
 * ({ webgpu, webgl2, webgl, mobile, deviceMemory }); no navigator access
 * here, so the decision is deterministic and testable. */
function selectFluidBackend(signals) {
  var s = opts(signals);
  /* batch152 weak desktop fluid caps; deep-local-104: read the
   * constrained flag without mutating the caller's signals
   * object (a shared probe record gained mobile:true forever). */
  var mobile = !!(s.mobile || s.constrained);
  var forced = s.forceBackend || s.backend;
  var memory = num(s.deviceMemory, 4);
  function result(backend, gridSize, jacobiIterations, raymarchSteps, reason) {
    return { backend: backend, gridSize: gridSize,
      jacobiIterations: jacobiIterations, raymarchSteps: raymarchSteps,
      reason: reason };
  }
  if (forced === 'webgpu-compute' || forced === 'webgl2-raymarch' ||
      forced === 'sprite-fallback' || forced === 'cpu') {
    if (forced === 'webgpu-compute') {
      return result(forced, mobile ? 64 : 96, 40, 64, 'forced');
    }
    if (forced === 'webgl2-raymarch') {
      return result(forced, mobile ? 24 : 32, 40, 48, 'forced');
    }
    if (forced === 'sprite-fallback') return result(forced, 0, 0, 0, 'forced');
    return result(forced, 24, 40, 0, 'forced');
  }
  if (s.webgpu) {
    if (mobile || memory <= 2) {
      return result('webgpu-compute', 64, 32, 48,
        'WebGPU compute, reduced grid for mobile/memory');
    }
    return result('webgpu-compute', 96, 40, 64, 'WebGPU compute available');
  }
  if (s.webgl2) {
    return result('webgl2-raymarch', mobile ? 24 : 32, 40, 48,
      'no WebGPU; CPU solver feeding a WebGL2 ray-march volume');
  }
  if (s.webgl) {
    return result('sprite-fallback', 0, 0, 0,
      'WebGL1 only: no sampler3D volume, use sprite smoke');
  }
  return result('cpu', 24, 40, 0, 'no GPU API signalled; CPU solver only');
}

/* ======================================================================
 * Performance helpers
 * ======================================================================
 * Adaptive quality controller: frame-time EMA drives tier steps.
 * Tier ids/grid sizes follow the retired gfx QUALITY_MODES fluidGrid
 * intent but sized for a 3D volume (512^3 is not a thing, so cinematic caps at 128^3 GPU
 * / and CPU use should stay at the low tiers). Hysteresis: step down
 * only when the EMA stays above downFrameMs, step up only when it stays
 * below upFrameMs (up < down, the gap is the dead band), plus a
 * cooldown after every change. Deterministic: an internal clock
 * advances by frameMs when nowMs is not supplied.
 */
var FLUID_QUALITY_TIERS = [
  { id: 'compatibility', gridSize: 32, jacobiIterations: 24, raymarchSteps: 24 },
  { id: 'mobile', gridSize: 48, jacobiIterations: 32, raymarchSteps: 40 },
  { id: 'balanced', gridSize: 64, jacobiIterations: 40, raymarchSteps: 56 },
  { id: 'ultra', gridSize: 96, jacobiIterations: 48, raymarchSteps: 72 },
  { id: 'cinematic', gridSize: 128, jacobiIterations: 64, raymarchSteps: 96 }
];
/* deep-local-104: exported tier table was mutable — one poisoned
 * entry (gridSize/jacobiIterations) repriced every later
 * controller. Freeze entries + table (vehicles catalog rule). */
FLUID_QUALITY_TIERS.forEach(function (t) { Object.freeze(t); });
Object.freeze(FLUID_QUALITY_TIERS);

function createAdaptiveQualityController(options) {
  var o = opts(options);
  /* deep-local-104: tiers:[null] threw on t.id in findIndex, and
   * an unbounded tier array was retained whole. Keep at most 64
   * object entries; none valid reads as the default table. */
  var tiers = Array.isArray(o.tiers)
    ? o.tiers.filter(function (t) { return t && typeof t === 'object'; }).slice(0, 64)
    : [];
  if (!tiers.length) tiers = FLUID_QUALITY_TIERS;
  var minIndex = clamp(Math.round(num(o.minTierIndex, 0)), 0, tiers.length - 1);
  var maxIndex = clamp(Math.round(num(o.maxTierIndex, tiers.length - 1)),
    minIndex, tiers.length - 1);
  var namedIndex = tiers.findIndex(function (t) { return t.id === o.initialTier; });
  var index = clamp(Math.round(num(o.initialTierIndex,
    namedIndex >= 0 ? namedIndex : 2)), minIndex, maxIndex);
  var targetFrameMs = Math.max(1, num(o.targetFrameMs, 1000 / 60));
  var downFrameMs = Math.max(1, num(o.downFrameMs, targetFrameMs * 1.2)); /* deep-local-104: negative down inverted the dead band */
  var upFrameMs = num(o.upFrameMs, targetFrameMs * 0.72);
  if (upFrameMs >= downFrameMs) upFrameMs = downFrameMs * 0.8;
  var emaTauMs = Math.max(1, num(o.emaTauMs, 500));
  var sustainDownMs = Math.max(0, num(o.sustainDownMs, 500));
  var sustainUpMs = Math.max(0, num(o.sustainUpMs, 2000));
  var cooldownMs = Math.max(0, num(o.cooldownMs, 2000));

  var emaFrameMs = null;
  var clockMs = 0;
  var lastChangeMs = -Infinity;
  var aboveSinceMs = null;
  var belowSinceMs = null;

  function update(frameMs, nowMs) {
    var dt = num(frameMs, NaN);
    if (!(dt > 0)) {
      return { tier: tiers[index], tierIndex: index, changed: false,
        direction: 0, emaFrameMs: emaFrameMs };
    }
    clockMs = (nowMs === undefined || nowMs === null)
      ? clockMs + dt : Math.max(clockMs, num(nowMs, clockMs));
    if (emaFrameMs === null) emaFrameMs = dt;
    else {
      var alpha = 1 - Math.exp(-dt / emaTauMs);
      emaFrameMs += alpha * (dt - emaFrameMs);
    }
    if (emaFrameMs > downFrameMs) {
      if (aboveSinceMs === null) aboveSinceMs = clockMs;
    } else aboveSinceMs = null;
    if (emaFrameMs < upFrameMs) {
      if (belowSinceMs === null) belowSinceMs = clockMs;
    } else belowSinceMs = null;

    var changed = false, direction = 0;
    var cooledDown = clockMs - lastChangeMs >= cooldownMs;
    if (cooledDown && aboveSinceMs !== null &&
        clockMs - aboveSinceMs >= sustainDownMs && index > minIndex) {
      index -= 1; changed = true; direction = -1;
    } else if (cooledDown && belowSinceMs !== null &&
        clockMs - belowSinceMs >= sustainUpMs && index < maxIndex) {
      index += 1; changed = true; direction = 1;
    }
    if (changed) {
      lastChangeMs = clockMs;
      aboveSinceMs = null;
      belowSinceMs = null;
    }
    return { tier: tiers[index], tierIndex: index, changed: changed,
      direction: direction, emaFrameMs: emaFrameMs };
  }

  return {
    update: update,
    getTier: function () { return tiers[index]; },
    getTierIndex: function () { return index; },
    getEmaFrameMs: function () { return emaFrameMs; },
    getThresholds: function () {
      return { targetFrameMs: targetFrameMs, downFrameMs: downFrameMs,
        upFrameMs: upFrameMs };
    },
    setTierIndex: function (next) {
      index = clamp(Math.round(num(next, index)), minIndex, maxIndex);
      aboveSinceMs = null; belowSinceMs = null;
      return tiers[index];
    },
    reset: function (nextIndex) {
      if (nextIndex !== undefined) {
        index = clamp(Math.round(num(nextIndex, index)), minIndex, maxIndex);
      }
      emaFrameMs = null; aboveSinceMs = null; belowSinceMs = null;
      lastChangeMs = -Infinity;
      return tiers[index];
    }
  };
}

/* GPU memory-budget tracker. Allocations are named; re-allocating an
 * existing id resizes it (delta checked against the budget). An
 * allocation that would exceed the budget is rejected (state
 * unchanged) unless { force: true }. Pure bookkeeping — the caller
 * owns the actual GPU objects. */
function createGpuMemoryBudget(options) {
  var o = opts(options);
  var budgetBytes = Math.max(0, num(o.budgetBytes, 256 * 1024 * 1024));
  var allocations = new Map();
  var usedBytes = 0;

  function usage() {
    return {
      budgetBytes: budgetBytes, usedBytes: usedBytes,
      remainingBytes: budgetBytes - usedBytes,
      fractionUsed: budgetBytes > 0 ? usedBytes / budgetBytes : 1,
      overBudget: usedBytes > budgetBytes,
      allocationCount: allocations.size
    };
  }
  function allocate(id, bytes, allocOptions) {
    var ao = opts(allocOptions);
    var size = Math.max(0, Math.round(num(bytes, 0)));
    var existing = allocations.get(id);
    var delta = size - (existing ? existing.bytes : 0);
    if (!ao.force && usedBytes + delta > budgetBytes) {
      return Object.assign({ ok: false, id: id, bytes: size,
        reason: 'over-budget' }, usage());
    }
    /* deep-local-104: zero-byte allocations never hit the byte
     * budget, so distinct ids grew the Map unbounded (100k ids
     * retained, list() O(n) each call). Cap entries at 4096 —
     * real buffer names are a handful; resizing an existing id
     * is always allowed, excess new ids shed honestly. */
    if (!existing && allocations.size >= 4096) {
      return Object.assign({ ok: false, id: id, bytes: size,
        reason: 'too-many-allocations' }, usage());
    }
    allocations.set(id, { bytes: size,
      kind: typeof ao.kind === 'string' && ao.kind ? ao.kind.slice(0, 64) : 'buffer' });
    usedBytes += delta;
    return Object.assign({ ok: true, id: id, bytes: size }, usage());
  }
  function release(id) {
    var existing = allocations.get(id);
    if (!existing) return false;
    allocations.delete(id);
    usedBytes -= existing.bytes;
    return true;
  }
  return {
    allocate: allocate,
    release: release,
    releaseAll: function () { allocations.clear(); usedBytes = 0; },
    canAllocate: function (bytes) {
      return usedBytes + Math.max(0, num(bytes, 0)) <= budgetBytes;
    },
    get: function (id) {
      var a = allocations.get(id);
      return a ? { id: id, bytes: a.bytes, kind: a.kind } : null;
    },
    list: function () {
      return Array.from(allocations.entries()).map(function (entry) {
        return { id: entry[0], bytes: entry[1].bytes, kind: entry[1].kind };
      });
    },
    usage: usage,
    setBudgetBytes: function (bytes) {
      budgetBytes = Math.max(0, num(bytes, budgetBytes));
      return usage();
    }
  };
}

/* Bytes for the WGSL fluid buffers at a grid size: vel ping-pong
 * (vec4f x2) + scal ping-pong (vec4f x2) + pressure ping-pong (f32 x2)
 * + divergence (f32) = 76 bytes/cell, + 96-byte params uniform.
 * Optional density texture for the ray-march (bytesPerTexel, default 0
 * = not counted; pass 1 for R8 or 4 for RGBA8/f32). */
function fluidBufferBytes(nx, ny, nz, options) {
  var o = opts(options);
  nx = Math.max(1, Math.round(num(nx, 64)));
  ny = Math.max(1, Math.round(num(ny, nx)));
  nz = Math.max(1, Math.round(num(nz, nx)));
  var cells = nx * ny * nz;
  var perCell = 76 + Math.max(0, num(o.textureBytesPerCell, 0));
  return saturateBytes(cells * perCell + 96);
}

/* Context-loss recovery state machine (pure; wire it to canvas events):
 *   active --onContextLost--> lost --beginRebuild--> rebuilding
 *   rebuilding --onRebuildSuccess--> restored --markActive--> active
 *   rebuilding --onRebuildFailure--> lost (retry) or failed (attempts
 *     exhausted); rebuilding --checkTimeout past deadline--> failed
 *   any --reset--> active
 * Invalid transitions are ignored and reported, never thrown. Times
 * are caller-supplied ms (monotonic); omitted times reuse the last. */
var CONTEXT_LOSS_TRANSITIONS = {
  active: ['lost'],
  lost: ['rebuilding', 'failed'],
  rebuilding: ['restored', 'lost', 'failed'],
  restored: ['active', 'lost'],
  failed: []
};
Object.keys(CONTEXT_LOSS_TRANSITIONS).forEach(function (k) {
  Object.freeze(CONTEXT_LOSS_TRANSITIONS[k]);
});
Object.freeze(CONTEXT_LOSS_TRANSITIONS); /* deep-local-104 */
function createContextLossStateMachine(options) {
  var o = opts(options);
  var maxAttempts = clamp(Math.round(num(o.maxRebuildAttempts, 3)), 1, 100); /* deep-local-104: finite-huge attempts retried effectively forever */
  var rebuildTimeoutMs = Math.max(0, num(o.rebuildTimeoutMs, 10000));
  var state = 'active';
  var attempts = 0;
  var lostCount = 0;
  var restoredCount = 0;
  var lastNowMs = 0;
  var rebuildStartedMs = null;
  var history = [];

  function transition(next, nowMs, reason) {
    var from = state;
    state = next;
    /* deep-local-104: retained history (64 entries) kept caller
     * reason strings whole; bound each to 128 chars. */
    history.push({ from: from, to: next, atMs: nowMs,
      reason: typeof reason === 'string' ? reason.slice(0, 128) : '' });
    if (history.length > 64) history.shift();
    return { state: state, changed: true, from: from, attempts: attempts };
  }
  function ignored(reason) {
    return { state: state, changed: false, from: state,
      attempts: attempts, reason: reason };
  }
  function now(nowMs) {
    if (nowMs !== undefined && nowMs !== null) {
      lastNowMs = Math.max(lastNowMs, num(nowMs, lastNowMs));
    }
    return lastNowMs;
  }

  return {
    getState: function () { return state; },
    getAttempts: function () { return attempts; },
    getCounts: function () {
      return { lost: lostCount, restored: restoredCount, attempts: attempts };
    },
    getHistory: function () { return history.slice(); },
    isUsable: function () { return state === 'active' || state === 'restored'; },
    onContextLost: function (nowMs) {
      var t = now(nowMs);
      if (state !== 'active' && state !== 'restored') {
        return ignored('context loss ignored in state ' + state);
      }
      lostCount += 1;
      attempts = 0;
      rebuildStartedMs = null;
      return transition('lost', t, 'context-lost');
    },
    beginRebuild: function (nowMs) {
      var t = now(nowMs);
      if (state !== 'lost') return ignored('rebuild requires lost state');
      if (attempts >= maxAttempts) {
        return transition('failed', t, 'rebuild attempts exhausted');
      }
      attempts += 1;
      rebuildStartedMs = t;
      return transition('rebuilding', t, 'rebuild attempt ' + attempts);
    },
    onRebuildSuccess: function (nowMs) {
      var t = now(nowMs);
      if (state !== 'rebuilding') return ignored('no rebuild in progress');
      rebuildStartedMs = null;
      restoredCount += 1;
      return transition('restored', t, 'rebuild succeeded');
    },
    onRebuildFailure: function (nowMs) {
      var t = now(nowMs);
      if (state !== 'rebuilding') return ignored('no rebuild in progress');
      rebuildStartedMs = null;
      if (attempts >= maxAttempts) {
        return transition('failed', t, 'rebuild attempts exhausted');
      }
      return transition('lost', t, 'rebuild failed, retry available');
    },
    checkTimeout: function (nowMs) {
      var t = now(nowMs);
      if (state !== 'rebuilding' || rebuildStartedMs === null) {
        return ignored('not rebuilding');
      }
      if (t - rebuildStartedMs > rebuildTimeoutMs) {
        rebuildStartedMs = null;
        return transition('failed', t, 'rebuild timed out');
      }
      return ignored('rebuild within deadline');
    },
    markActive: function (nowMs) {
      var t = now(nowMs);
      if (state !== 'restored') return ignored('only restored can activate');
      attempts = 0;
      return transition('active', t, 'resources live');
    },
    reset: function (nowMs) {
      var t = now(nowMs);
      attempts = 0;
      rebuildStartedMs = null;
      if (state === 'active') return ignored('already active');
      return transition('active', t, 'reset');
    }
  };
}

/* ---------- exports ---------- */
var UniverseFluid = {
  /* solver */
  createFluidSolver: createFluidSolver,
  solverMemoryBytes: solverMemoryBytes,
  /* plume / steam / shadowing */
  STANDARD_PRESSURE_PA: STANDARD_PRESSURE_PA,
  ambientPressurePa: ambientPressurePa,
  prandtlMeyerDeg: prandtlMeyerDeg,
  areaMachRatio: areaMachRatio,
  plumeExpansion: plumeExpansion,
  shockDiamondSpacing: shockDiamondSpacing,
  shockCellSpacingM: shockCellSpacingM,
  plumeRadiusAt: plumeRadiusAt,
  delugeSteamRate: delugeSteamRate,
  opticalDepthAlongRay: opticalDepthAlongRay,
  lightTransmittance: lightTransmittance,
  /* shaders + backend selection */
  FLUID_WGSL: FLUID_WGSL,
  FLUID_GL_VERTEX: FLUID_GL_VERTEX,
  FLUID_GL_FRAGMENT: FLUID_GL_FRAGMENT,
  FLUID_SHADER_META: FLUID_SHADER_META,
  selectFluidBackend: selectFluidBackend,
  /* performance helpers */
  FLUID_QUALITY_TIERS: FLUID_QUALITY_TIERS,
  createAdaptiveQualityController: createAdaptiveQualityController,
  createGpuMemoryBudget: createGpuMemoryBudget,
  fluidBufferBytes: fluidBufferBytes,
  CONTEXT_LOSS_TRANSITIONS: CONTEXT_LOSS_TRANSITIONS,
  createContextLossStateMachine: createContextLossStateMachine
};

root.UniverseFluid = UniverseFluid;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = UniverseFluid;
}
})(typeof window !== 'undefined' ? window : globalThis);
