/* root301 Moon warp advancement.
 * Root cause (root299 parking crawl 0.7 sim-s/wall-s at warp
 * 86400+skip): lcStage2AgeS returns visual age 0 while the upper
 * stage is still ATTACHED, _depGuidance clears f.parking so the
 * root248 parking exemption never applied in upper-stage-tli-wait,
 * and transitionFrameBudgetS youngCap(0)=1 sim-s per painted
 * frame throttled the whole wait (1 x 0.67 fps = 0.7). The slicer
 * (250 ms/frame at 0.2-0.7 fps) was secondary. Fix: attached is
 * not a young separation (mirror sep229), and per-frame caps /
 * slicer slice scale with measured frame wall time at warp>=100
 * or armed skip, bounded (cap x30, slice <=750 ms and <=half the
 * frame interval). 60 fps scale is 1: iPhone-normal, low-warp,
 * ascent, entry and young-trunk behaviour unchanged. Physics
 * substep ds untouched. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const extract = name => {
  const m = app.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}'));
  assert.ok(m, name + ' present');
  return eval('(' + m[0] + ')');
};
const warpFrameCap301 = extract('warpFrameCap301');
const slicerBudget301 = extract('slicerBudget301');
await import('../universe-anticipate.js');
const A = globalThis.UniverseAnticipate;
await import('../universe-entry-aero.js');
const EA = globalThis.UniverseEntryAero;

test('root301 attached upper stage is not a young separation', () => {
  assert.match(app, /upperStage\.attached\?null:lcStage2AgeS\(f\)/);
  /* no separation age -> no transition cap in TLI wait */
  assert.equal(EA.transitionFrameBudgetS({ stage2AgeS: null }), null);
  /* a real young separation still caps exactly as before */
  assert.equal(EA.transitionFrameBudgetS({ stage2AgeS: 0 }), 1);
  assert.equal(EA.transitionFrameBudgetS({ stage2AgeS: 10 }), 5);
  assert.equal(EA.transitionFrameBudgetS({ trunkAgeS: 1 }), 1);
});

test('root301 caps scale with frame time only at warp/skip, bounded x30', () => {
  /* 60 fps: unchanged at any warp (iPhone-normal) */
  assert.equal(warpFrameCap301(0.5, 1 / 60, 86400, true, 'upper-stage-tli', false), 0.5);
  assert.equal(warpFrameCap301(1, 1 / 60, 100, false, 'phasing', false), 1);
  /* SwiftShader 0.67 fps TLI burn cap: 0.5 -> 15 sim-s/frame */
  assert.equal(warpFrameCap301(0.5, 1.49, 100, false, 'upper-stage-tli', false), 15);
  /* bound: a 10 s stall frame cannot buy more than x30 */
  assert.equal(warpFrameCap301(2, 10, 86400, true, 'transfer', false), 60);
  /* low warp / ascent unchanged even on slow frames */
  assert.equal(warpFrameCap301(1, 2, 10, false, 'upper-stage-tli-wait', false), 1);
  assert.equal(warpFrameCap301(0.5, 2, 1, false, '', false), 0.5);
  /* entry, deorbit and young trunk never scaled */
  assert.equal(warpFrameCap301(2, 2, 86400, true, 'earth-entry', false), 2);
  assert.equal(warpFrameCap301(2, 2, 86400, true, 'return-deorbit', false), 2);
  assert.equal(warpFrameCap301(1, 2, 86400, true, 'return-coast', true), 1);
  assert.equal(warpFrameCap301(null, 2, 86400, true, 'transfer', false), null);
});

test('root301 slicer slice follows frame time at warp, bounded 750ms', () => {
  assert.equal(slicerBudget301(250, 1 / 60, 86400, true), 250);
  assert.ok(slicerBudget301(8, 1 / 60, 86400, false) <= 9);
  assert.equal(slicerBudget301(250, 1.49, 86400, true), 745);
  assert.equal(slicerBudget301(8, 5, 86400, false), 750);
  assert.equal(slicerBudget301(8, 2, 10, false), 8);
  assert.equal(slicerBudget301(32, 2, 1, false), 32);
  let now = 0;
  const s = A.createTimeSlicer({ budgetMs: 8, now: () => now });
  assert.equal(s.setBudgetMs(745), 745);
  s.begin(); now = 700; assert.equal(s.shouldYield(1), false);
  now = 800; assert.equal(s.shouldYield(1), true);
  assert.equal(s.setBudgetMs(1e9), 1000);
  assert.equal(s.setBudgetMs(NaN), 1000);
});

test('root301 parking wait advances >>0.7 sim-s/wall-s headless', async () => {
  await import('../universe-spine.js');
  await import('../universe-physics.js');
  const P = globalThis.UniversePhysics;
  const muE = P.bodies.earth[1], muM = P.bodies.moon[1];
  const Re = P.bodies.earth[0], Rm = P.bodies.moon[0];
  const inc = 28.608 * Math.PI / 180, D = 354217e3;
  const rate = Math.sqrt(muE / D ** 3), w = [0, Math.cos(-inc), -Math.sin(-inc)];
  const moonState = t => { const a = 4.8 + rate * t, c = Math.cos(a), sn = Math.sin(a);
    return { id: 'moon', p: [D * c, D * sn * w[1], D * sn * w[2]],
      v: [-D * rate * sn, D * rate * c * w[1], D * rate * c * w[2]], mu: muM, radius: Rm }; };
  const earth = { id: 'earth', p: [0, 0, 0], v: [0, 0, 0], mu: muE, radius: Re, pole: [0, 0, 1] };
  const mk = () => { const rp = Re + 177e3, ra = Re + 241e3, a = (rp + ra) / 2;
    const vA = Math.sqrt(muE * (2 / ra - 1 / a));
    const s = P.start([ra, 0, 0], [0, vA * Math.cos(inc), vA * Math.sin(inc)]);
    s.propulsion = { dryKg: 10487, fuelKg: 4245, kitKg: 1683, ispS: 300,
      thrustN: 1600, usedDeltaVMps: 0, destinationId: 'moon',
      spacecraft: 'crew-dragon', shieldId: 'lunar',
      guidancePhase: 'upper-stage-tli-wait',
      upperStage: { attached: true, dryKg: 3900, fuelKg: 25504,
        thrustN: 981000, ispS: 348, usedDvMps: 0, burnedKg: 0 } };
    return s; };
  /* measured guidance step cost, ds=20 (app fast near-Earth ds) */
  let s = mk(), t = 0; const t0 = performance.now();
  for (let n = 0; n < 100; n++) { const m = moonState(t);
    P.step(s, 20, { p: m.p, v: m.v }, [earth, m], P.G0, 30000); t += 20; }
  const msPerStep = (performance.now() - t0) / 100;
  /* frame model at root299 parking: 0.67 fps, warp 86400 + skip.
   * Old: cap 1 sim-s/frame -> 0.67 sim-s/wall-s. New: no cap,
   * slicer 745 ms, substeps <=480, ds 20. */
  const frameWallS = 1.49;
  const sliceMs = slicerBudget301(250, frameWallS, 86400, true);
  const stepsPerFrame = Math.min(480, Math.floor(sliceMs / msPerStep));
  const simPerWall = stepsPerFrame * 20 / (frameWallS + sliceMs / 1000);
  assert.ok(simPerWall > 100,
    `parking advance ${simPerWall.toFixed(0)} sim-s/wall-s ` +
    `(ms/step ${msPerStep.toFixed(2)}, steps/frame ${stepsPerFrame}) vs old 0.7`);
  /* physics unchanged: same fixture flown at app ds (20 near
   * Earth / 60 far / 10 near Moon) still captures in the moon205
   * envelope; frame grouping does not change ds. */
  s = mk(); t = 0;
  while (t < 60 * 86400) { const m = moonState(t);
    const md = P.norm(P.sub(s.p, m.p));
    const dt = md < 8e7 ? 10 : P.norm(s.p) < 3e7 ? 20 : 60;
    P.step(s, dt, { p: m.p, v: m.v }, [earth, m], P.G0, 30000); t += dt;
    if (s.propulsion.guidancePhase === 'lunar-orbit') break; }
  assert.equal(s.propulsion.guidancePhase, 'lunar-orbit');
  assert.ok(t / 86400 < 30, `capture day ${(t / 86400).toFixed(2)}`);
  const m = moonState(t), rel = P.sub(s.p, m.p), relV = P.sub(s.v, m.v);
  const rM = P.norm(rel), vM = P.norm(relV), eps = vM * vM / 2 - muM / rM;
  assert.ok(eps < 0, 'bound lunar orbit');
  const h = P.cross(rel, relV);
  const e = P.norm(P.sub(P.mul(P.cross(relV, h), 1 / muM), P.mul(rel, 1 / rM)));
  const aM = -muM / (2 * eps);
  const periKm = (aM * (1 - e) - Rm) / 1000, apoKm = (aM * (1 + e) - Rm) / 1000;
  assert.ok(periKm > 800 && periKm < 1600, `peri ${Math.round(periKm)}`);
  assert.ok(apoKm > 15000 && apoKm < 40000, `apo ${Math.round(apoKm)}`);
  assert.ok(s.propulsion.fuelKg > 1000, `fuel ${Math.round(s.propulsion.fuelKg)}`);
});
