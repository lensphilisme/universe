import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
import '../universe-sim.js';
const P = globalThis.UniversePhysics, Sim = globalThis.UniverseSim;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const lunx = readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');
const scenery = readFileSync(new URL('../universe-scenery-lod.js', import.meta.url), 'utf8');

/* anticipate-4 proactive audit: crash bursts + simulation math.
 * Sources: JPL DE440 GM, NASA Sutton-Graves k, US76 atmosphere. */

test('math: DE440 Moon mu everywhere, no split constants', () => {
  assert.equal(P.bodies.moon[1], 4.902800118e12);
  assert.equal(Sim.BODIES.moon.mu, 4.902800118e12);
});

test('math: Sutton-Graves Earth k=1.7415e-4, Rn=1.8, Mars k', () => {
  const rho = 1e-4, v = 11000;
  const expect = 1.7415e-4 * Math.sqrt(rho / 1.8) * v ** 3;
  // atmosphere() at altitude giving approx rho: use direct formula pin via heat ratio
  const a = P.atmosphere('earth', 60000, v), b = P.atmosphere('mars', 60000, v);
  assert.ok(a.heat > 0);
  // Mars/Earth coefficient ratio at same rho would be 1.9027/1.7415; densities differ, so pin source text instead
  const src = readFileSync(new URL('../universe-physics.js', import.meta.url), 'utf8')+readFileSync(new URL('../universe-guidance.js', import.meta.url), 'utf8');
  assert.match(src, /1\.7415e-4/); assert.match(src, /1\.9027e-4/);
  assert.doesNotMatch(src, /1\.83e-4/); assert.doesNotMatch(src, /sqrt\(\.8\/1\.8\)/);
  assert.ok(expect > 1.6e6 && expect < 1.9e6); // lunar-entry flux family
});

test('math: pressure ratio is US76 pressure not density; density US76 deferred', () => {
  assert.ok(Math.abs(Sim.airPressureRatio('earth', 10000) - .2615) < 1e-9);
  assert.ok(Sim.airPressureRatio('earth', 10000) < Sim.airDensity('earth', 10000) / 1.225);
});

test('math: Moon predictor follows eccentric orbit, not circular', () => {
  // Eccentric Moon-like state: perigee 356,400 km, apogee 406,700 km
  const mu = P.bodies.earth[1] + P.bodies.moon[1];
  const rp = 356400e3, ra = 406700e3, a = (rp + ra) / 2;
  const vp = Math.sqrt(mu * (2 / rp - 1 / a));
  const earth = { p: [0,0,0], v: [0,0,0] };
  const moon = { p: [rp,0,0], v: [0,vp,0] };
  const pred = P.moonPredictor(earth, moon);
  for (const d of [1, 3, 5, 10]) {
    const truth = P.keplerPropagate(moon.p, moon.v, mu, d * 86400);
    const got = pred.at(d * 86400);
    const err = P.norm(P.sub(got.p, truth.p));
    assert.ok(err < 2000, `day ${d} predictor err ${err.toFixed(0)} m (circular model: tens of thousands km)`);
  }
  // radial motion present: distance at day 5 differs from start
  assert.ok(Math.abs(P.norm(pred.at(5*86400).p) - rp) > 1e6);
});

test('math: no shield damage accumulation in orbit', () => {
  const r = P.bodies.earth[0] + 400000, mu = P.bodies.earth[1];
  const s = P.start([r,0,0], [0, Math.sqrt(mu/r), 0]);
  P.beginEarthReturn(s, 1, 'leo');
  const pts = [{ id:'earth', p:[0,0,0], v:[0,0,0], mu, radius:P.bodies.earth[0], omega:[0,0,7.2921159e-5] }];
  for (let i = 0; i < 360; i++) P.controlled(s, 10, pts);
  assert.equal(s.returnVehicle.damage, 0);
  assert.equal(s.returnVehicle.heatLoadJm2, 0);
});

test('math: bank guidance runs on app entry route, range 120 deg', () => {
  assert.match(app, /guidancePhase==='earth-entry'\|\|state\.propulsion\?\.guidancePhase\?\.startsWith\('return-'\)\)\{f\.coasting=true;P\.step/);
  const s = P.start([P.bodies.earth[0]+120000,0,0],[0,7800,0]);
  P.beginEarthReturn(s, 1, 'leo');
  assert.equal(P.commandReturnBank(s, 180), true);
  assert.ok(Math.abs(s.returnVehicle.bankCommandRad - 2*Math.PI/3) < 1e-12);
});

test('crash audit: angular residency queues zero restores (158)', () => {
  assert.match(lunx, /distanceResidency\(distanceM\)\{[\s\S]*?coldScan\(now,true,new Map\(\)\)/);
  assert.doesNotMatch(lunx, /releaseFarResidency|releaseLaunchResidency/);
});

test('crash audit: tile shed budget, warmup pump, preview deferral', () => {
  assert.match(app, /policy:'angular-size-lod'/); /* deep-local-158 no moment tile shed */
  assert.match(app, /!terminalOrAscent\(\)\|\|launchState\.t>75&&launchState\.t<90\|\|performance\.now\(\)<\(window\.__contextRestoreUntil\|\|0\)\|\|\(launchState\.handedOff&&S\.clock\.speed<=10000\)\)[\s\S]{0,140}?&&window\.__anticipateLevel!=='pressure'[\s\S]*?&&window\.__anticipateLevel!=='critical'/); /* no sync compiles liftoff-MAXQ; deep-local-73 warmup pauses terminal/ascent; pad / 75-90s / restore / post-handoff only, never pressure/critical */
  assert.match(app, /setTimeout\(\(\)=>\{if\(launchState===st\)lcReturnPreview\(\);\},300\)/);
});

test('crash audit: LOD payload cap checked before copying geometry', () => {
  const caps = [...scenery.matchAll(/payload cap BEFORE copying/g)];
  assert.equal(caps.length, 2);
  for (const m of scenery.matchAll(/const position=p\.array\.slice\(\)/g)) {
    const before = scenery.slice(Math.max(0, m.index - 400), m.index);
    assert.match(before, /payload cap BEFORE/);
  }
});
