/* root287 analytic close-ocean wind-wave normal perturbation.
 * Fault: splash ocean smooth navy gradient, no wave texture
 * (root285/286 reports); no measured wave-normal asset in tree;
 * root242 hash-cell checker correctly removed. Fix is a
 * disclosed ANALYTIC model (not measured data): five directional
 * sine components, tangent-projection phase, close-range gate,
 * ocean mask m168, footprint anti-alias fade. Numeric mirror:
 * oceanWave287 in universe-continuous-earth.js. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import E from '../universe-continuous-earth.js';
const ce = readFileSync(new URL('../universe-continuous-earth.js', import.meta.url), 'utf8');
const wave = (o) => E.oceanWave287(o);

test('root287 wave normal variation bounded, RMS moderate sea', () => {
  let maxTilt = 0, sumSq = 0, n = 0;
  for (let x = -200; x <= 200; x += 1.7)
    for (let y = -200; y <= 200; y += 1.9) {
      const w = wave({ p: [x, y], camAltM: 17, fragDistM: 30, mask: 1, timeS: 123.4 });
      assert.ok(Number.isFinite(w.tilt));
      maxTilt = Math.max(maxTilt, w.tilt);
      sumSq += w.tilt * w.tilt; n++;
    }
  const rms = Math.sqrt(sumSq / n);
  /* sum of component slope amplitudes = hard bound 0.6238 */
  assert.ok(maxTilt <= 0.6238 + 1e-9, `tilt bounded ${maxTilt}`);
  assert.ok(maxTilt > 0.35, `variation actually present ${maxTilt}`);
  assert.ok(rms > 0.15 && rms < 0.25, `RMS slope moderate sea ${rms}`);
  assert.ok(Math.atan(maxTilt) < 0.56, 'normal tilt angle < 32 deg');
});

test('root287 zero at altitude gate and distance gate (orbit untouched)', () => {
  for (const camAltM of [8000, 25000, 200000, 400000])
    assert.equal(wave({ p: [10, 20], camAltM, fragDistM: 30, mask: 1 }).gate, 0);
  for (const fragDistM of [4000, 20000, 200000])
    assert.equal(wave({ p: [10, 20], camAltM: 17, fragDistM, mask: 1 }).gate, 0);
  assert.equal(wave({ p: [10, 20], camAltM: 17, fragDistM: 30, mask: 1 }).gate, 1);
});

test('root287 no discontinuity at fade (gate continuous, slope -> 0)', () => {
  let prev = null;
  for (let alt = 1000; alt <= 9000; alt += 25) {
    const w = wave({ p: [37, -52], camAltM: alt, fragDistM: 30, mask: 1, timeS: 7 });
    if (prev) assert.ok(Math.abs(w.gate - prev.gate) < 0.011 /*smoothstep max deriv 1.5/range*25m step*/,
      `alt gate step at ${alt}: ${prev.gate} -> ${w.gate}`);
    prev = w;
  }
  prev = null;
  for (let d = 200; d <= 4500; d += 25) {
    const w = wave({ p: [37, -52], camAltM: 17, fragDistM: d, mask: 1, timeS: 7 });
    if (prev) assert.ok(Math.abs(w.gate - prev.gate) < 0.011 /*smoothstep max deriv 1.5/range*25m step*/,
      `dist gate step at ${d}: ${prev.gate} -> ${w.gate}`);
    prev = w;
  }
  /* slope magnitude scales with gate: just inside fade ~ flat */
  const inside = wave({ p: [37, -52], camAltM: 7990, fragDistM: 30, mask: 1, timeS: 7 });
  assert.ok(inside.tilt < 0.001, `near-zero slope at gate edge ${inside.tilt}`);
});

test('root287 land gate zero (m168=0 untouched at any range)', () => {
  for (const camAltM of [0, 17, 1500, 7000]) {
    const w = wave({ p: [10, 20], camAltM, fragDistM: 30, mask: 0 });
    assert.equal(w.gate, 0); assert.equal(w.tilt, 0);
  }
});

test('root287 footprint fade averages subpixel waves (no checker alias)', () => {
  const near = wave({ p: [37, -52], camAltM: 17, fragDistM: 30, mask: 1, footprintM: 0.05, timeS: 7 });
  const far = wave({ p: [37, -52], camAltM: 1500, fragDistM: 1500, mask: 1, footprintM: 6, timeS: 7 });
  assert.ok(far.tilt < near.tilt, 'coarse footprint reduces slope variance');
  /* RMS over a patch collapses toward the long swell only */
  let sNear = 0, sFar = 0, n = 0;
  for (let x = -100; x <= 100; x += 2.3) for (let y = -100; y <= 100; y += 2.7) {
    sNear += wave({ p: [x, y], camAltM: 17, fragDistM: 30, mask: 1, footprintM: 0.05, timeS: 7 }).tilt ** 2;
    sFar += wave({ p: [x, y], camAltM: 1500, fragDistM: 1500, mask: 1, footprintM: 6, timeS: 7 }).tilt ** 2;
    n++;
  }
  assert.ok(Math.sqrt(sFar / n) < 0.6 * Math.sqrt(sNear / n),
    `footprint RMS ${Math.sqrt(sFar / n)} vs near ${Math.sqrt(sNear / n)}`);
});

test('root287 shader wiring: analytic label, gates, mask, cache key', () => {
  assert.match(ce, /earth-photo-root289/);
  assert.match(ce, /analytic wind-wave/);
  assert.match(ce, /not measured data/);
  assert.match(ce, /waveGate287=\(1\.-smoothstep\(1500\.,8000\.,camAlt287\)\)/);
  assert.match(ce, /1\.-smoothstep\(400\.,4000\.,length\(cameraPosition-vW168\)\)/);
  assert.match(ce, /q287=vec2\(dot\(vW168-cameraPosition,eastW287\),dot\(vW168-cameraPosition,southW287\)\)/);
  assert.match(ce, /mix\(dot\(normal,hv168\),waveNdh287,waveGate287\*m168\)/);
  assert.match(ce, /ndv285=mix\(ndvH168,clamp\(waveNdv287,0\.,1\.\),waveGate287\)/);
  assert.match(ce, /_waveSimMs287=simMs;state\._waveAnchor287/);
  assert.doesNotMatch(ce, /uWaveT287/); /*epoch omega*t fp32 trap, root287a*/
  /* no hash/checker revival in the wave block */
  const block = ce.slice(ce.indexOf('root287 analytic wind-wave normal (see'),
    ce.indexOf('if(uMaskOn168>.5&&mu168>0.){', ce.indexOf('root287 analytic wind-wave normal (see')));
  assert.doesNotMatch(block.slice(block.indexOf('*/')+2).replace(/\/\*[\s\S]*?\*\//g,''), /fract\(|hash|floor\(/);
});

test('root287 epoch-time phase offsets exact (root287a fp32 trap)', () => {
  /* simMs is epoch ms: omega*t ~ 7.6e9 rad, fp32 ulp ~512 rad.
   * CPU float64 offsets + shader k*dir.q must equal the mirror
   * phase at p=pCam+q mod 2pi, far from pad tangent point. */
  const pCam = [5300000, -1200000], q = [13.7, -42.1], t = 1798562653.55;
  const off = E.wavePhaseOffsets287(pCam, t);
  E.WAVE287.forEach((c, i) => {
    const k = 2 * Math.PI / c.lambda;
    const shader = k * (c.dir[0] * q[0] + c.dir[1] * q[1]) + off[i];
    const mirror = k * (c.dir[0] * (pCam[0] + q[0]) + c.dir[1] * (pCam[1] + q[1]))
      - Math.sqrt(9.81 * k) * t + c.phi;
    let d = Math.abs((shader - mirror) % (2 * Math.PI));
    d = Math.min(d, 2 * Math.PI - d);
    assert.ok(d < 1e-5, `component ${i} phase diff ${d}`);
    assert.ok(off[i] >= 0 && off[i] < 2 * Math.PI);
  });
  /* anchor wiring: tangentAltitude supplies pCam, clock via updateAltitude */
  assert.match(ce, /_wavePCam287=\[R\*x\/r,R\*z\/r\]/);
  assert.match(ce, /wavePhaseOffsets287\(state\._wavePCam287/);
});
