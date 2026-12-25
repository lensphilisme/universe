import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const require = createRequire(import.meta.url);
const RT = require('../universe-runtime.js');

test('193 stamp', () => assert.match(read('universe-build.js'), /2026-12-24-deep-local-198/));

test('193 refraction cap: native 4K main, target capped 1920x1080 px', () => {
  assert.equal(RT.REFRACTION_MAX_PIXELS193, 1920 * 1080);
  assert.equal(RT.refractionScale(3840, 2160, 1), 0.5); /* cinematic at native 4K */
  assert.equal(RT.refractionScale(3840, 2160, 0.5), 0.5); /* auto unchanged */
  assert.equal(RT.refractionScale(1920, 1080, 1), 1);
  assert.equal(RT.refractionScale(7680, 4320, 1), 0.25);
  assert.equal(RT.refractionScale(0, 0, 1), 1); /* invalid dims keep request */
  assert.equal(RT.refractionScale(3840, 2160, NaN), 0.5);
  /* exact target bytes: HalfFloat mipmapped + MSAA4 renderbuffers */
  assert.equal(RT.transmissionTargetBytes(3840, 2160, 1), 486604800);
  assert.equal(RT.transmissionTargetBytes(3840, 2160, RT.refractionScale(3840, 2160, 1)), 121651200);
  const cine = read('universe-cinematic.js');
  assert.match(cine, /UniverseRuntime\.refractionScale195\(_dw193,_dh193,q\.transmissionScale\?\?1,_rt195\)/); /*195b residency factor under 193 cap*/
  assert.match(cine, /native main buffer \(3840x2160 stays 3840x2160\)/);
});

test('193 wider census helpers: backing, shader source, CPU retained', () => {
  const buf = new ArrayBuffer(1024);
  const a = new Uint8Array(buf, 0, 256), b = new Uint8Array(buf, 256, 256);
  assert.equal(RT.backingExtraBytes([a, b]), 512); /* retained beyond counted views */
  assert.equal(RT.backingExtraBytes([new Uint8Array(buf)]), 0);
  assert.equal(RT.backingExtraBytes([]), 0);
  assert.equal(RT.shaderSourceBytes(['abc', 'abc', 'de', 42, '']), 2 * (3 + 2)); /* deduped, UTF-16 */
  const cube = { images: [{ width: 512, height: 512, src: 'x' }, { data: new Uint8Array(100) }, { width: 4, height: 4 }] };
  assert.equal(RT.cpuRetainedExtraBytes(cube), 512 * 512 * 4 + 100); /* plain size stub face = 0 */
  assert.equal(RT.cpuRetainedExtraBytes({ image: { width: 8, height: 8, src: 'y' } }), 0);
  const app = read('app.js');
  for (const f of ['app.js', 'simulation-app.js', 'observation-app.js']) {
    assert.match(read(f), /residencyWiderTotalMiBEstimate/, f);
    assert.match(read(f), /censusWider193/, f);
  }
  assert.match(app, /backingExtraBytes\(new Set\(\[\.\.\.seenAttrArrays,\.\.\.seenBacking193\]\)\)/);
  assert.match(app, /geometryCpuCopyMiB:_mib\(geoBytes\)/);
  assert.match(app, /renderer\.info\.programs/);
});

test('193 defer sky/Sun/Moon/night in Simulation until first need', () => {
  const app = read('app.js');
  assert.match(app, /if\(isSimulationEntry\(\)&&\(key==='sun'\|\|key==='moon'\)\)return 'deferred'/);
  assert.match(app, /defer193\('sky',function\(\)\{queuePlanetTexture\('assets\/tex\/sky\/nasa-milkyway-2020\.jpg'/);
  assert.match(app, /defer193\('night',function\(\)\{acquireSharedTexture\(TEX_NIGHT,'globe:earth-night'\)/);
  assert.match(app, /baseTexScheduler\?\.trigger\('sun','193-first-need'\)/);
  assert.match(app, /baseTexScheduler\?\.trigger\('moon','193-first-need'\)/);
  assert.match(app, /launchState\.t>=0\)\|\|S\.flight\.simOrbit\|\|S\.flight\.physicalTransfer/);
  assert.match(app, /if\(!isSimulationEntry\(\)\|\|_defer193\.released\)\{load\(\);return;\}/); /* Observation unchanged */
});

test('193 freezeRigid exempts Dragon parent chain, freezes rigid leaves', () => {
  const ctx = { window: {}, console, performance, URL, location: { href: 'https://example.test/' }, setTimeout, clearTimeout };
  vm.createContext(ctx);
  vm.runInContext(read('lunx-model.js'), ctx);
  const M = ctx.window.LunxModel;
  const node = (name, parent) => {
    const o = { name, parent: parent || null, children: [], matrixAutoUpdate: true,
      updateMatrix() { this.updated = true; },
      traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); } };
    if (parent) parent.children.push(o);
    return o;
  };
  const root = node('root'), dragonParent = node('upperParent', root),
    dragon = node('upper', dragonParent), leaf = node('leaf', dragon),
    sibling = node('sibling', root), leaf2 = node('leaf2', sibling);
  const T = { PropertyBinding: { parseTrackName: n => ({ nodeName: n }), findNode: () => null } };
  const stats = M.freezeRigid(T, root, [], [dragon]);
  assert.equal(dragon.matrixAutoUpdate, true, 'protected Dragon live');
  assert.equal(dragonParent.matrixAutoUpdate, true, 'Dragon parent exempt');
  assert.equal(root.matrixAutoUpdate, true, 'root live');
  assert.equal(leaf.matrixAutoUpdate, false, 'rigid leaf under Dragon frozen');
  assert.equal(sibling.matrixAutoUpdate, false, 'unrelated branch frozen');
  assert.equal(leaf2.matrixAutoUpdate, false);
  assert.ok(stats.protectedAncestors >= 1);
  const model = read('lunx-model.js');
  assert.match(model, /freezeRigid\(T,model,\[clip\],\[upper\]\)/);
  assert.match(model, /freezeRigid\(T,model,clips,\[upper\]\)/);
});

test('193 return/orbit Dragon view 24 m exact', () => {
  const Cam = vm.runInNewContext(read('universe-launch-cam.js') + ';UniverseLaunchCam;');
  assert.equal(Cam.handoffView('dragon', { dist: 24, fov: 60 }).cameraOrbit.zoom, 1);
  assert.ok(Math.abs(Cam.handoffView('chase', { dist: 300, fov: 60 }).cameraOrbit.zoom - 300 / 24) < 1e-12);
  assert.deepEqual([...Cam.destinationZoomLimits('chase')], [7 / 24, 2000 / 24]);
  const app = read('app.js');
  assert.match(app, /const distance=24; \/\*193 return Dragon view 24 m exact/);
  assert.match(app, /\.setLength\(24\)\.add\(_destOriginV\); \/\*193 return Dragon 24 m exact\*\//);
  assert.match(app, /\.setLength\(24\)\.add\(_destOriginV\); \/\*193 orbit Dragon 24 m exact\*\//);
  assert.ok(!app.includes('setLength(24.256)'), 'old 24.256 base gone');
});
