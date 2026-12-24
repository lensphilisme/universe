/* 195b geometry CPU release + RT/MSAA budget.
 * Base candidate194 census: wider 835-859 MiB, geometry 104,
 * CPU images 31.3, render targets 38, MSAA extra 49.2,
 * shadow 8-32 MiB. Local only, no stamp bump (parent merges). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const require = createRequire(import.meta.url);
const RT = require('../universe-runtime.js');
const MiB = 1048576;

test('195b RT budget: device pixel ceilings, native 4K preserved', () => {
  /* Desktop 4K panel, DPR 2 request: ceiling ratio 1 = native
   * panel pixels, never a sub-native cut. Cinematic exempt. */
  const d4k = RT.rtBudget195({ cssW: 3840, cssH: 2160, requestedRatio: 2, samples: 4, widerMiB: 859 });
  assert.equal(d4k.ratio, 1);
  assert.equal(d4k.width, 3840); assert.equal(d4k.height, 2160);
  assert.equal(RT.rtBudget195({ cssW: 3840, cssH: 2160, requestedRatio: 2, samples: 4, widerMiB: 859, cinematic: true }).ratio, 2);
  /* iPad-class constrained: 1024x1366 @1.5 = 3.14M px capped to
   * 1080p pixels (ratio ~1.218); iPhone 390x844 @1.5 under ceiling. */
  const ipad = RT.rtBudget195({ cssW: 1024, cssH: 1366, requestedRatio: 1.5, samples: 4, constrained: true, widerMiB: 0 });
  assert.ok(Math.abs(ipad.ratio - Math.sqrt(1920 * 1080 / (1024 * 1366))) < 1e-9);
  assert.equal(RT.rtBudget195({ cssW: 390, cssH: 844, requestedRatio: 1.5, samples: 4, constrained: true, widerMiB: 0 }).ratio, 1.5);
  /* Weak desktop ceiling 1440p. */
  assert.equal(RT.rtBudget195({ cssW: 2560, cssH: 1440, requestedRatio: 2, samples: 4, weakDesktop: true, widerMiB: 0 }).ratio, 1);
});

test('195b RT budget: residency factor steps, close/cinematic exempt, gate numbers', () => {
  assert.equal(RT.rtResidencyFactor195({ constrained: true, widerMiB: 859 }), .75);
  assert.equal(RT.rtResidencyFactor195({ constrained: true, widerMiB: 800 }), .85);
  assert.equal(RT.rtResidencyFactor195({ constrained: true, widerMiB: 700 }), .92);
  assert.equal(RT.rtResidencyFactor195({ constrained: true, widerMiB: 600 }), 1);
  assert.equal(RT.rtResidencyFactor195({ constrained: true, widerMiB: 859, close: true }), 1);
  assert.equal(RT.rtResidencyFactor195({ widerMiB: 859 }), 1, 'desktop wider 859 not over threshold');
  assert.equal(RT.rtResidencyFactor195({ weakDesktop: true, widerMiB: 1200 }), .85);
  /* Desktop 1080p gate arithmetic: drawing+MSAA 36 B/px at
   * samples 4, shadow 2048 = 32 MiB, refraction .5 = ~29 MiB. */
  const g = RT.rtBudget195({ cssW: 1920, cssH: 1080, requestedRatio: 1, samples: 4, widerMiB: 859, shadowSize: 2048, transmissionAllowed: true, transmissionScale: .5 });
  assert.equal(g.drawingBytes, 1920 * 1080 * 36);
  assert.equal(g.msaaExtraBytes, 1920 * 1080 * 28);
  assert.equal(g.shadowSize, 1024, '196 wider>500 shadow cap');
  assert.equal(g.shadowBytes, 8 * MiB);
  assert.ok(Math.abs(g.transmissionBytes / MiB - 29.0) < .1);
  /* Constrained wider 859: ratio and shadow/refraction resize. */
  const c = RT.rtBudget195({ cssW: 390, cssH: 844, requestedRatio: 1.5, samples: 4, constrained: true, widerMiB: 859, shadowSize: 2048 });
  assert.equal(c.ratio, 1.125);
  assert.equal(c.shadowSize, 1024);
  assert.equal(c.shadowBytes, 8 * MiB);
  assert.equal(RT.shadowSize195(2048, { constrained: true, widerMiB: 859, cinematic: true }), 2048);
  assert.equal(RT.shadowSize195(1024, { constrained: true, widerMiB: 859 }), 1024, 'never grows');
  assert.equal(RT.refractionScale195(1920, 1080, .5, { allowed: true, constrained: true, widerMiB: 859 }), .375);
  assert.equal(RT.refractionScale195(1920, 1080, .5, { allowed: false }), .25, 'gate-closed deferred floor');
  assert.equal(RT.refractionScale195(3840, 2160, 1, { allowed: true, cinematic: true }), .5, '193 cap intact');
});

function loadAssets() {
  const ctx = { console, performance, URL, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search: '' },
    navigator: { userAgent: 'node' }, document: { getElementById: () => null } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  ctx.window.LunxAssets.__ctx = ctx; /* realm-matched typed arrays */
  return ctx.window.LunxAssets;
}
const attr = (arr, itemSize) => ({ array: arr, itemSize, count: arr.length / itemSize,
  usage: 35044, version: 0, onUploadCallback: null,
  onUpload(cb) { this.onUploadCallback = cb; },
  set needsUpdate(v) { if (v) this.version++; } });
function fakeGeometry(assembly = 'booster', kind = 'lunx-booster-v60') {
  const position = attr(new Float32Array(3000), 3);
  const normal = attr(new Float32Array(3000), 3);
  const index = attr(new Uint32Array(3000), 1);
  return { attributes: { position, normal }, index, morphAttributes: {},
    boundingSphere: { radius: 10 }, boundingBox: { min: {}, max: {} },
    userData: { v60StreamSource: { assembly, key: '1:root.0', kind, direct: { attributes: { position: {}, normal: {} }, index: {} }, meshopt: null } },
    _listeners: {}, addEventListener(k, fn) { this._listeners[k] = fn; } };
}

test('195b/196 geometry eligibility: package address, upper admitted, derived kept', () => {
  const A = loadAssets();
  assert.equal(A.geometryEligible195(fakeGeometry(), null).ok, true);
  assert.equal(A.geometryEligible195(fakeGeometry('upper'), null).ok, true, '196 upper admitted with restore address');
  assert.equal(A.geometryEligible195(fakeGeometry('site', 'lunx-site-v60-gpu-candidate'), null).reason,
    'meshopt-address-missing');
  const dyn = fakeGeometry(); dyn.attributes.position.usage = 35048;
  assert.equal(A.geometryEligible195(dyn, null).ok, false);
  const derived = fakeGeometry(); derived.attributes.hardwareFinish = attr(new Float32Array(4000), 4);
  assert.equal(A.geometryEligible195(derived, null).ok, true, '196 derived stream kept, package attrs released');
  const shared = fakeGeometry();
  shared.attributes.position = attr(new Float32Array(new ArrayBuffer(48000), 0, 3000), 3);
  assert.equal(A.geometryEligible195(shared, null).ok, true, '196 shared backing sliced on arm');
  assert.equal(A.geometryEligible195(fakeGeometry(), { skinned: true }).ok, false);
});

test('195b staged upload releases CPU arrays after onUpload, count preserved', async () => {
  const A = loadAssets();
  const g = fakeGeometry();
  const mesh = { geometry: g, children: [] };
  const report = await A.stageGeometryCpu195(null, [{ children: [mesh] }], { force: true, batchBytes: 1024 });
  assert.equal(report.armed, 1);
  assert.ok(report.bytes >= 8192);
  assert.ok(g.attributes.position.version > 0, 'staged forced re-upload');
  assert.equal(g.attributes.position.array.length, 3000, 'not released before upload confirms');
  for (const a of [g.attributes.position, g.attributes.normal, g.index]) a.onUploadCallback();
  assert.equal(g.attributes.position.array.length, 0, 'CPU array released');
  assert.equal(g.attributes.position.count, 1000, 'draw count preserved');
  assert.equal(g.index.count, 3000);
  assert.equal(g.userData.cpuRelease195.state, 'released');
  const rep = A.geometryCpuReport195();
  assert.equal(rep.released, 1);
  assert.equal(rep.releasedBytes, report.bytes);
  /* needsUpdate on released attribute is guarded (no empty
   * re-upload); it schedules restore, which fails honestly here
   * (no package fetch in node) and keeps the released state. */
  g.attributes.position.needsUpdate = true;
  await new Promise(r => setTimeout(r, 50));
  assert.equal(g.userData.cpuRelease195.state, 'released');
  assert.ok(A.geometryCpuReport195().restoreFailures >= 1);
});

test('195b meshopt address capture validates against live attributes', () => {
  const A = loadAssets();
  const g = fakeGeometry('booster', 'lunx-booster-v60-gpu-candidate');
  /* directTypes live in the vm realm; match constructors. */
  const F32 = vm.runInContext('Float32Array', A.__ctx), U32 = vm.runInContext('Uint32Array', A.__ctx);
  g.attributes.position.array = new F32(3000);
  g.attributes.normal.array = new F32(3000);
  g.index.array = new U32(3000);
  const json = { meshes: [{ primitives: [{ mode: 4, attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
    accessors: [
      { type: 'VEC3', componentType: 5126, count: 1000, bufferView: 0, byteOffset: 0 },
      { type: 'VEC3', componentType: 5126, count: 1000, bufferView: 1, byteOffset: 0 },
      { type: 'SCALAR', componentType: 5125, count: 3000, bufferView: 2, byteOffset: 0 }],
    bufferViews: [0, 1, 2].map(i => ({ byteStride: [12, 12, 4][i],
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: i * 100, byteLength: 50, mode: 'ATTRIBUTES', byteStride: [12, 12, 4][i], count: 1000 } } })) };
  const parser = { json, associations: new Map([[{}, { meshes: 0, primitives: 0 }]]) };
  const mesh = {};
  parser.associations.set(mesh, { meshes: 0, primitives: 0 });
  mesh.geometry = g;
  const addr = A.meshoptGeometry195(parser, mesh);
  assert.equal(addr.attributes.position.view, 0);
  assert.equal(addr.attributes.position.length, 12000);
  assert.equal(addr.index.count, 3000);
  g.userData.v60StreamSource.meshopt = addr;
  assert.equal(A.geometryEligible195(g, null).ok, true);
});

test('195b wiring: census GPU/CPU split, batch guard, context restore, RT sync', () => {
  const app = read('app.js'), assets = read('lunx-assets.js');
  const batch = read('universe-vehicle-batch.js'), cine = read('universe-cinematic.js');
  assert.match(app, /geometryCpuReleased195MiB/);
  assert.match(app, /_geoGpu195Bytes=geoBytes\+releasedGeo195Bytes/);
  assert.match(app, /stageGeometryCpu195\?\.\(THREE,Object\.values\(roots196\)/);
  assert.match(app, /restoreGeometryCpu195\?\.\(null,\{rearm:'upload'\}\)/);
  assert.match(app, /rtBudget195\(\{cssW:innerWidth/);
  assert.match(app, /__geometryStageHold195/);
  assert.match(assets, /meshopt:gpuCandidate\?meshoptGeometry195\(gltf\.parser,o\):null/);
  assert.match(assets, /decodeGltfBuffer\(target,ext\.count,ext\.byteStride,source,ext\.mode,ext\.filter\)/);
  assert.match(batch, /a\.array\.length!==a\.count\*a\.itemSize/);
  assert.match(cine, /refractionScale195/);
  assert.match(cine, /shadowSize195/);
  for (const f of ['simulation-app.js', 'observation-app.js'])
    assert.match(read(f), /geometryCpuReleased195MiB/, f);
});
