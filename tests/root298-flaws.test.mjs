/* root298 flaw-fix lane (headless, local, stamp 275, NO push):
 * 1. Planner panel called the window 'feasible' (plane-only)
 *    while the planner verdict was plan does NOT close
 *    (root297: feasible=false, TEI day 40.7, splashDay null).
 *    Title/verdict label must integrate the planner result.
 * 2. Camera capsuleDistanceM drifted 29->37 m in ascent with
 *    chosen dist 17 exact: recorder measured camera->s2 origin,
 *    camera targets s2+20.3 m. Metric fixed to capsule centre.
 * 3. Details open state: element never recreated by render();
 *    opening/planner-landing scrolls it into panel view.
 * 4. Mars static ~5,350 m/s price stale (2026-12-29 ideal
 *    9,450; next window escape 2028-11-24 ideal 4,529) and
 *    return dv not in dvNeeded: date-aware capture-only price. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js');

function loadPlannerBlock() {
  const block = app.slice(app.indexOf('/* root292 planner:start'),
    app.indexOf('/* root292 planner:end */'));
  assert.ok(block.length > 1000);
  const sandbox = { console, setTimeout, clearTimeout, Map, JSON, Math,
    D2R: Math.PI / 180, LC_CAPE: { latDeg: 28.6084, lonDeg: -80.6043 },
    _lwNorm: v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); },
    _lwDot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    _lwCross: (a, b) => [a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
  vm.createContext(sandbox);
  vm.runInContext(block, sandbox);
  return sandbox;
}

test('root298 planner label: infeasible/incomplete plain, feasible clean', () => {
  const { lcPlanner298Label } = loadPlannerBlock();
  assert.equal(typeof lcPlanner298Label, 'function');
  /* root297 exact verdict shape */
  const bad = lcPlanner298Label({ state: 'result', feasible: false,
    captureDay: 7.58, splashDay: null, teiDay: 40.7 });
  assert.equal(bad.bad, true);
  assert.match(bad.short, /plan does NOT close/);
  assert.match(bad.long, /TEI day 40\.7/);
  assert.match(bad.long, /no splash in horizon/);
  assert.match(bad.long, /plane-feasible only, NOT a proven round trip/);
  assert.match(bad.long, /warnings only/);
  const ok = lcPlanner298Label({ state: 'result', feasible: true,
    captureDay: 7.6, splashDay: 18.3, teiDay: 13.5 });
  assert.equal(ok.bad, false);
  assert.match(ok.long, /full plan closes/);
  for (const st of [{ state: 'idle' }, { state: 'running' }]) {
    const l = lcPlanner298Label(st);
    assert.equal(l.pending, true);
    assert.match(l.long, /plane-only/);
  }
  const un = lcPlanner298Label({ state: 'unavailable' });
  assert.equal(un.bad, true);
  assert.match(un.long, /Planner unavailable/);
  assert.match(un.long, /plane-only/);
});

test('root298 panel wiring: label in title/verdict, verdict reset per epoch, Go ungated', () => {
  const panel = app.slice(app.indexOf('function lcShowWindowChoice'));
  const panelBlock = panel.slice(0, panel.indexOf('function startLaunch'));
  assert.match(panelBlock, /lcPlanner298Label\(planner298\)/);
  assert.match(panelBlock, /_pl298\.short/);
  assert.match(panelBlock, /_pl298\.long/);
  assert.match(panelBlock, /planner298=\{state:'result',feasible:!!st\.plan\.feasible/);
  assert.match(panelBlock, /planner298=\{state:'running'\}; \/\* root298: new epoch/);
  assert.match(panelBlock, /planner298=\{state:'unavailable'\}/);
  /* warnings only: Go handler still reads no planner verdict */
  const go = panelBlock.slice(panelBlock.indexOf('btnGo.onclick=()=>{'));
  const goBlock = go.slice(0, go.indexOf('tick();'));
  assert.doesNotMatch(goBlock, /feasible|planner298|st\.plan/);
  assert.doesNotMatch(panelBlock, /btnGo\.disabled=true;[^}]*planner/);
});

test('root298 details: open survives render, scrolls into view on open/land', () => {
  const panel = app.slice(app.indexOf('function lcShowWindowChoice'));
  const panelBlock = panel.slice(0, panel.indexOf('function startLaunch'));
  /* render() rewrites text nodes only; it never recreates the
   * details element nor writes .open — open state persists. */
  assert.doesNotMatch(panelBlock, /detailsEl\.open\s*=/);
  assert.match(panelBlock, /detailsEl\.addEventListener\('toggle'/);
  assert.match(panelBlock, /detailsEl\.scrollIntoView/);
  assert.match(panelBlock,
    /if\(detailsEl&&detailsEl\.open&&plannerEl\)\s*\n?\s*try\{plannerEl\.scrollIntoView/);
});

test('root298 camera metric: capsule centre anchor law, drift geometry', () => {
  /* Geometry proof: camera exactly 17 m from s2+20.3 axis point;
   * distance to s2 origin = |17*dir - 20.3*axis| drifts with
   * pitch-over (29 vertical -> 37.3 axis-anti-aligned) while
   * distance to capsule centre stays 17. */
  const distToOrigin = cosang =>
    Math.hypot(17 - 20.3 * cosang, 20.3 * Math.sqrt(1 - cosang * cosang));
  assert.ok(Math.abs(distToOrigin(-Math.sin(0.18)) - 28.7) < 0.2,
    'pad ~29 m to s2 origin at pitch 0.18');
  assert.ok(Math.abs(distToOrigin(-1) - 37.3) < 0.01,
    'pitched-over 37.3 m to s2 origin, chosen dist still 17');
  /* Provider measures the centre, mirroring launch-cam law. */
  assert.match(app, /capsuleCentre298/);
  assert.match(app, /new THREE\.Vector3\(0,20\.3,0\)\.applyQuaternion\(_cq\)/);
  assert.match(app, /launchState\.t>=launchState\.dragonSepT/);
  assert.match(app, /distanceTo\(capsuleCentre298\)<=60/);
  assert.match(app,
    /capsuleDist=Math\.round\(worldCamera\.position\.distanceTo\(capsuleCentre298\)\)/);
  assert.doesNotMatch(app,
    /capsuleDist=Math\.round\(worldCamera\.position\.distanceTo\(_cp\)\)/);
  /* NDC projects the same centre (root294 integrator note). */
  assert.match(app, /const v=capsuleCentre298\.clone\(\);v\.project\(worldCamera\)/);
  /* Dragon gradient untouched by this lane: no gradient code here. */
  assert.doesNotMatch(app.slice(app.indexOf('capsuleCentre298'),
    app.indexOf('capsuleCentre298') + 2000), /gradient/i);
});

test('root298 Mars price: dated anchors, capture-only, return excluded', () => {
  const WT = require('../universe-walkthrough.js');
  const now = WT.marsPrice298(Date.UTC(2026, 11, 29), 10487, 54144);
  assert.equal(now.dvNeededMps, 9450);
  assert.equal(now.captureOnly, true);
  assert.equal(now.returnDvIncluded, false);
  assert.deepEqual(now.returnDvRangeMps, [2335, 3691]);
  assert.match(now.label, /capture-only/);
  assert.match(now.label, /return Δv is NOT in this price/);
  assert.match(now.label, /24 Nov 2028 ~4,529/);
  const next = WT.marsPrice298(Date.UTC(2028, 5, 1), 10487, 54144);
  assert.equal(next.dvNeededMps, 4529);
  const dp = WT.designerPlan({ dest: 'mars', vehicle: 'falcon-heavy',
    spacecraft: 'crew-dragon', kit: 51582, onboard: 2562, fuel: 54144,
    dry: 10487, flown: 64631, dv: 5350, req: 3226, shield: 'lunar',
    reserveT: 0, epochMs: Date.UTC(2026, 11, 29), craft: { ispS: 300 } });
  assert.equal(dp.dvNeededMps, 9450, 'designer needed is date-aware');
  assert.equal(dp.dvNeededScope, 'capture-only (return Δv not included)');
  assert.equal(dp.marsPrice.captureOnly, true);
  assert.ok(dp.hard.some(s => /capture-only/.test(s)), dp.hard.join(' | '));
  assert.match(WT.designerRows(dp)[2], /capture-only \(return Δv not included\)/);
  const sum = WT.summaryText({ dest: 'mars', spacecraft: 'crew-dragon',
    vehicle: 'falcon-heavy', fuel: 54144, kit: 51582, onboard: 2562,
    dv: 5350, req: 3226, reqKg: 18348, flown: 64631, dry: 10487,
    epochMs: Date.UTC(2026, 11, 29) });
  assert.match(sum.line, /capture-only price ~9,450/);
  assert.equal(sum.warn, true);
  /* No stale static price presented as current anywhere. */
  const wt = read('universe-walkthrough.js');
  assert.doesNotMatch(wt, /needs ~5,350|total ~5,350|capture needs ~5,350/);
  assert.match(WT.DESTINATIONS.mars.note, /return Δv is not in it/);
});

test('root298 Mars price live: planMarsTransfer when ephemeris loaded', async () => {
  await import('../universe-physics.js');
  globalThis.Astronomy = require('../lib/astronomy.browser.min.js');
  const WT = require('../universe-walkthrough.js');
  const live = WT.marsPrice298(Date.UTC(2026, 11, 30), 10487, 54144);
  assert.equal(live.source, 'live-planMarsTransfer');
  assert.ok(live.dvNeededMps > 8500 && live.dvNeededMps < 10500,
    'live Dec-2026 price near probe 9,450: ' + live.dvNeededMps);
  assert.equal(live.departureDvMps + live.captureDvMps,
    live.dvNeededMps);
  assert.match(live.label, /escape ~/);
  const live28 = WT.marsPrice298(Date.UTC(2028, 5, 2), 10487, 54144);
  assert.equal(live28.source, 'live-planMarsTransfer');
  assert.ok(live28.dvNeededMps > 4200 && live28.dvNeededMps < 4900,
    'live next-window price near probe 4,529: ' + live28.dvNeededMps);
  /* cached: same day+bucket returns identical object */
  assert.equal(WT.marsPrice298(Date.UTC(2028, 5, 2, 12), 10487, 54144),
    live28);
});
