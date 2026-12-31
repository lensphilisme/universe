/* root285 splash daylight + contact-speed latch.
 * TaskC flight: daylight ocean splash state true (alt0, buried0,
 * floating, daylight01 1) but pixels uniform (0,0,23), and
 * contactSpeed 0.19 m/s vs ~7 m/s descent. Guidance
 * surfaceContactStep latches pre-restraint air.speed then sets
 * s.v=wind; the app contact then sampled the restrained state and
 * overwrote it. First latch owns impact speed. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import '../universe-physics.js';
import '../universe-guidance.js';

const P = globalThis.UniversePhysics;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root285 guidance latch keeps pre-restraint contact speed', () => {
  const rv = {};
  const s = {
    p: [6371000, 0, 0], v: [400, -7, 0], elapsed: 100,
    air: { id: 'earth', h: -1, speed: 7.1, q: 30, heat: 0,
      relative: [-7, 1, 0], up: [1, 0, 0], wind: [400, 0, 0] },
  };
  assert.equal(P.surfaceContactStep(s, rv, null), true);
  assert.equal(rv.contactSpeedMps, 7.1);
  assert.equal(rv.impactVerticalMps, 7);
  assert.deepEqual(s.v, [400, 0, 0], 'restraint still applied after latch');
  assert.equal(s.air.speed, 0);
});

test('root285 app contact does not overwrite guidance pre-latch speed', () => {
  assert.match(app, /root285 first latch owns impact speed/);
  assert.match(app, /if\(!_preLatch285\)_rv\.contactSpeedMps=contactSpeed/);
});

test('root285 splash instrument captures sky drive and camera truth', () => {
  assert.match(app, /window\.__splash285=\{sunDot277:_sunDot277,day277:_day277/);
  assert.match(app, /earthSunDotUp:/);
  assert.match(app, /camFwdDotUp:/);
});

/* Visual root cause (flights root285d/e layer isolation): aged
 * daylight splash baseline all sample points (0,0,16..18);
 * hiding surface tiles/clouds/atmosphere/stars changed nothing;
 * hiding close-terrain patches revealed daylight ocean/sky
 * (35,41,56)..(101,115,133). Patch normal was true up
 * (dotOffset 1, dotSun 0.346) but material was diffuse-only
 * MeshLambert over near-black satellite ocean albedo: no ocean
 * skylight/Fresnel/glint/aerial haze. Fix at source: Earth close
 * patch is Earth surface — Standard material + photo family with
 * Earth-group uniforms — plus close-range ocean Fresnel sky
 * reflection in the photo shader (orbit disc untouched). */
const descent = readFileSync(new URL('../universe-descent-visual.js', import.meta.url), 'utf8');
const contEarth = readFileSync(new URL('../universe-continuous-earth.js', import.meta.url), 'utf8');

test('root285 Earth close patch shades as Earth surface, not Lambert', () => {
  assert.match(descent, /id==='earth'\s*\n?\s*\?new T\.MeshStandardMaterial/);
  assert.match(app, /makeTerrain\(THREE,data,targetMesh\.mesh\.material,view\.id\)/);
  assert.match(app, /patchEarthMaterial\(patch\.mesh\.material,0,earthCont\(\)\._photoU\)/);
});

test('root285 close ocean Fresnel sky reflection, orbit-gated', () => {
  assert.match(contEarth, /float F285=\.02\+\.98\*pow\(1\.-ndv285,5\.\)/); /*root287 ndv285 = wave-perturbed, gate-blended to ndvH168*/
  assert.match(contEarth, /close285=1\.-smoothstep\(8000\.,25000\.,camAlt285\)/);
  assert.match(contEarth, /earth-photo-root289/);
  /* Fresnel magnitude: grazing bright sky, steep deep blue */
  const F = ndv => 0.02 + 0.98 * Math.pow(1 - ndv, 5);
  assert.ok(F(0.17) > 0.35, 'grazing top-of-frame reflects sky');
  assert.ok(F(0.9) < 0.03, 'steep view stays deep water');
});
