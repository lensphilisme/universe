import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../universe-trajectory-map.js');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
const sim = readFileSync(new URL('../simulation.html', import.meta.url), 'utf8');
const obs = readFileSync(new URL('../observation.html', import.meta.url), 'utf8');
const D = 384400e3;
const at = (deg, r = D) => [r * Math.cos(deg * Math.PI / 180), 0, -r * Math.sin(deg * Math.PI / 180)];

test('live frame is inertial: Moon dot moves counterclockwise with time', () => {
  const a = M.liveGeometry({ planeDeg: 30, moonNowRel: at(0), moonArrivalRel: at(247), parkingAltKm: 200, targetLunarOrbitKm: 300 });
  const b = M.liveGeometry({ planeDeg: 20, moonNowRel: at(13), moonArrivalRel: at(260), parkingAltKm: 200, targetLunarOrbitKm: 300 });
  assert.ok(Math.abs(a.moonDeg) < 1e-9);
  assert.ok(Math.abs(b.moonDeg - 13) < 1e-9, 'moon moved CCW, not re-centred');
  assert.ok(Math.abs(b.arrivalAheadDeg - 247) < 1);
  assert.ok(b.planeDeg < a.planeDeg, 'angle shrinks toward window');
});

test('bad launch misses target orbit, good launch intercepts, captured phase honest', () => {
  const miss = M.liveGeometry({ planeDeg: 51.9, moonNowRel: at(0), moonArrivalRel: at(247), shipRel: at(40, 7000e3), phase: 'departure', parkingAltKm: 200, targetLunarOrbitKm: 300 });
  assert.equal(miss.verdict, 'MISS — no lunar orbit');
  assert.equal(miss.targetLunarOrbitKm, 300);
  assert.ok(miss.ship && miss.ship.frac > 0 && miss.ship.frac < 0.5);
  assert.ok(miss.shipMoonKm > 300000);
  const hit = M.liveGeometry({ planeDeg: 1.0, moonNowRel: at(0), moonArrivalRel: at(247), shipRel: at(40, 7000e3), phase: 'departure', parkingAltKm: 200, targetLunarOrbitKm: 100 });
  assert.equal(hit.verdict, 'INTERCEPT');
  const cap = M.liveGeometry({ planeDeg: 40, moonNowRel: at(0), moonArrivalRel: at(247), phase: 'lunar-orbit', parkingAltKm: 200, targetLunarOrbitKm: 0 });
  assert.equal(cap.verdict, 'IN LUNAR ORBIT');
});

test('drawLive labels: live Moon, ship dot, parking, target orbit, fallback, wedge', () => {
  const texts = [];
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'fillText') return (s) => texts.push(String(s));
      if (k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (typeof t[k] !== 'undefined') return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  const g = M.liveGeometry({ planeDeg: 51.9, moonNowRel: at(0), moonArrivalRel: at(247), shipRel: at(40, 7000e3), phase: 'departure', parkingAltKm: 200, targetLunarOrbitKm: 300 });
  M.drawLive(ctx, 390, 300, g);
  for (const s of ['Moon (live)', 'spacecraft', 'parking 200 km', 'target orbit 300 km', 'fallback return', 'projected path', '✕ MISS — no lunar orbit', 'SIDE VIEW — plane angle LIVE', '51.9°'])
    assert.ok(texts.some((x) => x.includes(s)), `label ${s}: ${texts.join('|')}`);
});

test('bubble opens anytime in Simulation only, 250ms live recompute', () => {
  assert.ok(sim.includes('universe-trajectory-map.js'));
  assert.ok(!obs.includes('universe-trajectory-map.js'));
  assert.match(app, /trajectoryMapBubble/);
  assert.match(app, /lcLiveMapState\(simMs\)/);
  assert.match(app, /lcShipPlaneDeg/);
  assert.match(app, /lcMoonPlaneDegAt\(epochMs,inc\)/);
  assert.match(app, /\},250\)/);
  assert.match(css, /body\.entry-simulation #trajectoryMapBubble\{display:flex\}/);
  assert.match(css, /body\.entry-observation #trajectoryMapBubble/);
  assert.match(app, /deep-local-17/);
});

test('fuel-short: reachable apoapsis from actual dv, turnaround verdict', () => {
  // ~1,880 m/s (Falcon 9 max declared) cannot reach Moon distance
  const apo = M.reachableApoKm(1880, 200);
  assert.ok(apo > 20000 && apo < 384400, `apo ${apo}`);
  assert.ok(M.reachableApoKm(3200, 200) > 384400, 'full departure dv reaches');
  const g = M.liveGeometry({ planeDeg: 1.0, moonNowRel: at(0), moonArrivalRel: at(247), phase: 'pad', parkingAltKm: 200, targetLunarOrbitKm: 300, dvAvailableMps: 1880 });
  assert.equal(g.fuelShort, true);
  assert.equal(g.verdict, 'FUEL SHORT — falls back');
  assert.equal(g.intercept, false);
  assert.ok(g.apoFrac > 0 && g.apoFrac < 1);
  const texts = [];
  const ctx = new Proxy({}, { get(t,k){ if(k==='fillText')return(s)=>texts.push(String(s)); if(k==='createRadialGradient')return()=>({addColorStop(){}}); return t[k]!==undefined?t[k]:()=>{}; }, set(t,k,v){t[k]=v;return true;} });
  M.drawLive(ctx, 390, 300, g);
  assert.ok(texts.some((x)=>x.includes('turnaround')), texts.join('|'));
  assert.ok(texts.some((x)=>x.includes('falls back to Earth')), texts.join('|'));
  assert.match(app, /dvAvailableMps/);
});
