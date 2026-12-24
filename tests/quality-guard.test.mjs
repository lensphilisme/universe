/* Terrain/texture quality guard (perf/one-space programme item 6):
 * memory-residency work (hold/evict/tiering) must never strand a body
 * at low tier or a neutral colour on approach. Pins:
 * - approach restore runs promptly behind a held planet/idle backlog;
 * - destination approach triggers restore + hires even with no base map;
 * - hires promotion rechecks the band after an idle restore (1440px
 *   moons the LOD loop cannot upgrade);
 * - globe LOD resumes after a launch freeze and re-upgrades on return;
 * - spacecraft files carry no tiering/capping references. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import R from '../universe-runtime.js';
import '../universe-lod.js';
const L = globalThis.UniverseLOD;
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const settle = () => new Promise((r) => setImmediate(r));

test('approach restore is not starved by a held planet/idle backlog', async () => {
  let hold = true;
  const allowed = (p) => !(hold && p >= R.BASE_TEX_PRIORITY.planet && p < R.BASE_TEX_PRIORITY.hires);
  const q = R.createTextureQueue(1, allowed);
  const order = [];
  const job = (name) => async () => { order.push(name); };
  // Boot backlog: 7 planet + idle fill, all held in Simulation.
  const pending = [];
  for (let i = 0; i < 7; i++) pending.push(q.request(job('planet' + i), R.BASE_TEX_PRIORITY.planet));
  for (let i = 0; i < 5; i++) pending.push(q.request(job('idle' + i), R.BASE_TEX_PRIORITY.idle));
  // Destination approach: base restore + destination detail, both approach.
  pending.push(q.request(job('mars-base-restore'), R.BASE_TEX_PRIORITY.approach));
  pending.push(q.request(job('mars-detail'), R.BASE_TEX_PRIORITY.approach));
  pending.push(q.request(job('earth-atlas'), R.BASE_TEX_PRIORITY.hires));
  await settle(); await settle();
  assert.deepEqual(order, ['mars-base-restore', 'mars-detail', 'earth-atlas'],
    'approach/essential stream during the hold; held jobs wait, never block');
  hold = false;
  q.pump();
  await Promise.all(pending);
  assert.equal(order.length, 15, 'held backlog drains after return to Observation');
});

test('destination approach restores an evicted/held body and streams hires without a base map', () => {
  assert.match(app, /if\(id===view\.id\|\|angle>0\.002\)window\.UniverseBaseTextures\?\.trigger\(id\);/,
    'visible destination bodies trigger approach-priority base restore');
  const detailFn = app.slice(app.indexOf('function prepareDestinationDetail'),
    app.indexOf('function destinationObject'));
  assert.match(detailFn, /window\.UniverseBaseTextures\?\.trigger\(id\);/,
    'destination detail triggers restore instead of bailing on a missing base map');
  assert.doesNotMatch(detailFn, /!rec\.src\.material\?\.map/,
    'missing base map no longer blocks destination hires');
  assert.match(app, /tex\.flipY=tex\.isCompressedTexture\?false:true;/,
    '192 detail JPG keeps globe UV orientation; KTX2 base flipY=false must not flip it');
  assert.match(app, /d\.material\.color\.set\(0xffffff\);/,
    'detail material is not tinted by the neutral eviction colour');
});

test('hires promotion rechecks the band after an idle restore (no low-tier lock-in)', () => {
  assert.match(app, /if\(loadTexHiAllowed\(key\)\)promoteHiTex\(key,mat\);else scheduleHiRecheck\(key,mat\);/,
    'base load arms a band recheck when promotion is not yet allowed');
  assert.match(app, /function scheduleHiRecheck\(key,mat\)\{[\s\S]*?if\(!mat\.map\)\{hiRecheckPending\[key\]=false;return;\}/,
    'recheck stops on eviction; the restore re-arms it');
  assert.match(app, /if\(mat\.map&&mat\.map\.image&&mat\.map\.image\.width>=tier\.width\)return;/,
    'promotion never downgrades a map the LOD loop already upgraded');
});

test('globe LOD resumes after a launch freeze and re-upgrades on approach', () => {
  const loaded = [];
  const ctl = L.createController({
    loadTexture(url, onLoad) { const t = { url, dispose() { this.disposed = true; } }; loaded.push(t); onLoad(t); },
    fetchJson(url, onOk) { onOk({ mars: { file: 'mars.jpg', width: 8192 } }); },
    now: () => 0,
  });
  const b = { id: 'mars', name: 'Mars', kind: 'planet', radius: 1,
    material: { map: null, needsUpdate: false }, position: { x: 1.5, y: 0, z: 0 },
    lowUrl: 'assets/tex/mars_2k.jpg' };
  const cam = { x: 0, y: 0, z: 0 };
  ctl.update([b], cam, 0); // band 3: hires
  assert.equal(ctl.state().bodies.mars.tier, 'high');
  assert.match(b.material.map.url, /hires\/mars\.jpg/);
  // Launch freeze: integration tick returns early, controller not updated
  // while the surface override would pin band 3. State must be untouched.
  const frozen = ctl.state().bodies.mars;
  assert.equal(frozen.band, 3);
  // Exit to a far observatory view: band drops, low tier restores.
  b.position = { x: 100, y: 0, z: 0 };
  ctl.update([b], cam, 1000);
  ctl.update([b], cam, 2000); // hysteresis
  assert.equal(ctl.state().bodies.mars.tier, 'low');
  assert.match(b.material.map.url, /mars_2k\.jpg/);
  // Approach again: full detail streams back in, no permanent low lock-in.
  b.position = { x: 1.5, y: 0, z: 0 };
  ctl.update([b], cam, 3000);
  ctl.update([b], cam, 4000);
  assert.equal(ctl.state().bodies.mars.tier, 'high');
  assert.match(b.material.map.url, /hires\/mars\.jpg/);
});

test('spacecraft textures are untouched by tiering/capping', () => {
  for (const f of ['lunx-assets.js', 'lunx-model.js', 'lunx-launch.js',
    'universe-falcon.js', 'universe-cinematic.js', 'universe-orbital-env.js',
    'universe-dragon-return.js']) { /* deep-local-78 falcon-tex/cockpit retired */
    const src = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /capStartupTexture|selectTextureTier|hiresTextureFile|effectiveTextureLimit/,
      f + ' must not tier or cap spacecraft textures');
  }
});
