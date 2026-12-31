/* root299 night-Earth checkerboard (headless, local, stamp 275,
 * NO push): root297 night ascent 72-97 km showed tan/black
 * checker diamonds. Root cause: earth_nightmap_2k texel is
 * 19.6 km; added at full strength (uNightStr168=1) with no
 * footprint fade, one texel magnifies to ~100+ screen px at
 * that range while tile imagery is unlit at night, so bilinear
 * land/ocean texels are the only surface signal. Fix: energy-
 * conserving texel-footprint fade (full <=8 px/texel so the far
 * disc is unchanged, 0.12 floor by 48 px/texel). No hash cells
 * (root242), Dragon gradient/launch-cam untouched. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = read('universe-continuous-earth.js');
const m = createRequire(import.meta.url)('../universe-continuous-earth.js');

test('root299 nightFade299: far disc full, close ascent floored', () => {
  assert.equal(typeof m.nightFade299, 'function');
  assert.equal(m.nightFade299(1), 1);      // far disc, texel subpixel
  assert.equal(m.nightFade299(6), 1);      // fade start (root300b)
  assert.ok(Math.abs(m.nightFade299(20) - 0.06) < 1e-9);
  assert.ok(Math.abs(m.nightFade299(150) - 0.06) < 1e-9); // root297 72 km
  const mid = m.nightFade299(12);
  assert.ok(mid > 0.06 && mid < 1, mid);
  // root300b altitude factor: mid-frame texel ~22px at 72 km alt
  // (before2 tan 9-29% checker) must floor; same texel from
  // >=300 km is footprint-only; limb texel 8px at 400 km glows.
  assert.ok(Math.abs(m.nightFade299(22, 72000) - 0.06) < 1e-9);
  assert.ok(Math.abs(m.nightFade299(14, 151000) - 0.06) < 1e-9);
  assert.ok(m.nightFade299(8, 400000) > 0.9);
  assert.ok(Math.abs(m.nightFade299(30, 400000) - 0.06) < 1e-9);
  assert.equal(m.nightFade299(NaN), 1);
  assert.equal(m.nightFade299(0), 1);
});

test('root300 shader: Jacobian long-axis footprint, derivatives unconditional', () => {
  // root299 length(fwidth) form never faded at grazing ascent
  // (texel ~100x10 px in frame -> read ~10 px/texel, fade ~1;
  // root299-moon-full 82.4 km pixels tan 42%, same as pre-fix).
  assert.doesNotMatch(src, /length\(fwidth\(guv168/);
  assert.match(src, /vec2 nJx300=dFdx\(guv168\*vec2\(2048\.,1024\.\)\);/);
  assert.match(src, /vec2 nJy300=dFdy\(guv168\*vec2\(2048\.,1024\.\)\);/);
  assert.match(src, /float nSmin300=sqrt\(max\(\.5\*\(nTr300-sqrt\(max\(nTr300\*nTr300-4\.\*nDet300\*nDet300,0\.\)\)\),1e-12\)\);/);
  assert.match(src, /float nTexPx299=1\.\/max\(nSmin300,1e-6\);/);
  assert.match(src, /float nAlt300=clamp\(300000\.\/max\(camAlt287,1000\.\),1\.,8\.\);/);
  assert.match(src, /float nFade299=1\.-\.94\*smoothstep\(6\.,20\.,nTexPx299\*nAlt300\);/);
  assert.match(src, /texture2D\(uNight168,guv168\)\.rgb\*vec3\(1\.8,1\.3,\.76\)\*nf168\*uNightStr168\*nFade299;/);
  // derivatives computed before/outside the night branch
  assert.ok(src.indexOf('nJx300=') < src.indexOf('if(uNightOn168>.5'),
    'derivatives must not sit in non-uniform control flow');
  // 197 orbit strength law untouched
  assert.equal(m.photoState168(196000).nightStrength, 1);
  assert.equal(m.photoState168(72500).nightStrength, 1);
});

test('root300 nightTexPx300: grazing texel fades, far disc full', () => {
  assert.equal(typeof m.nightTexPx300, 'function');
  // grazing 82 km ascent: texel 100 px wide x 10 px tall in frame
  assert.ok(Math.abs(m.nightTexPx300([.01, 0], [0, .1]) - 100) < 1e-6);
  assert.ok(Math.abs(m.nightFade299(m.nightTexPx300([.01, 0], [0, .1]), 82000) - 0.06) < 1e-9);
  // nadir same altitude, isotropic
  assert.ok(Math.abs(m.nightTexPx300([.01, 0], [0, .01]) - 100) < 1e-6);
  // far disc: texel subpixel, no fade (disc unchanged)
  assert.equal(m.nightFade299(m.nightTexPx300([2, 0], [0, 2])), 1);
  // ~210 km orbit nadir: ~53 px/texel, floored soft glow only
  // (2k data limit, root300b); grazing limb texel still glows.
  const orbit = m.nightFade299(m.nightTexPx300([1 / 53, 0], [0, 1 / 53]), 210000);
  assert.ok(Math.abs(orbit - 0.06) < 1e-9, orbit);
  assert.ok(m.nightFade299(8, 210000) > 0.5);
  // antimeridian wrap column: long-axis derivative survives, seam fades
  assert.ok(m.nightTexPx300([-2048, .001], [0, .01]) > 48);
  assert.equal(m.nightTexPx300(null, null), 1);
});

test('root299 gen carries the fade (integrator regen)', () => {
  const gen = read('gen/universe-continuous-earth.js');
  assert.match(gen, /nFade299/);
  assert.match(gen, /nSmin300/);
  assert.match(gen, /smoothstep\(6\.,20\.,nTexPx299\*nAlt300\)/);
});
