/* census235: 2.4 GiB census / 11 RGBA 4096 maps. Root measured:
 * the census234 diag harness served http://universe.local — an
 * insecure origin with no crypto.subtle — so KTX2 admission
 * correctly refused (pinned hashes unverifiable) and auto()
 * silently loaded original RGBA packages: tier never registered,
 * CPU bitmaps never released. Secure origin (https/localhost
 * equivalent): partitioned-gpu-candidate, tier 61 textures
 * resident 52.8 MiB, pad census 329.5 / wider 405.3 MiB.
 * Fixes: admission refusal names its reason (status/log), and the
 * RGBA fallback itself now distance-tiers (canvas slice of the
 * same authored image, full restore on close) + CPU-releases with
 * a package restore address. No quality/resolution cut close up.
 * Local only, NO PUSH. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function loadAssets(opts = {}) {
  const ctx = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search: '' },
    navigator: { userAgent: 'node' },
    document: { getElementById: () => null,
      createElement: () => ({ tagName: 'CANVAS', width: 0, height: 0,
        getContext: () => ({ drawImage() {} }) }) },
    fetch: async () => { throw Error('no net in test'); },
    AbortController, Blob, crypto: opts.crypto ?? globalThis.crypto };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  return ctx.window.LunxAssets;
}
const ordinary = w => ({ isTexture: true, isCompressedTexture: false, userData: {},
  image: { tagName: 'CANVAS', width: w, height: w },
  source: { data: null }, mipmaps: [], generateMipmaps: true,
  format: 1023, type: 5121, colorSpace: '', dispose() {} });

test('census235 admission refusal names crypto.subtle (insecure origin)', async () => {
  const A = loadAssets({ crypto: {} });
  A.setRenderer({ isWebGLRenderer: true, initTexture() {},
    extensions: { has: () => true } });
  assert.equal(await A.approvedGPURelease(new URLSearchParams(), null), false);
  const rep = A.gpuAdmissionReport235();
  assert.equal(rep.admitted, false);
  assert.match(rep.reason, /crypto\.subtle unavailable/);
});

test('census235 RGBA fallback upper 4096 tiers to 2048 + CPU release', async () => {
  const A = loadAssets();
  A.setRenderer({ isWebGLRenderer: true, initTexture() {} });
  const tex = ordinary(4096); tex.source.data = tex.image;
  const st = await A.stageUpload191([tex],
    () => ({ kind: 'lunx-upper-v60', hash: 'h-upper' }));
  const rep = A.vehicleTextureTierReport196();
  assert.equal(rep.textures, 1, 'ordinary fallback registers for tier');
  assert.equal(rep.dims[0].w, 2048, 'far tier resident at pad distance');
  assert.equal(rep.dims[0].level, 1);
  assert.ok(Math.abs(rep.residentMiB - 21.33) < 0.1,
    'resident priced at sliced tier, not 85.3 MiB full: ' + rep.residentMiB);
  assert.ok(st.releasedBytes > 20 * 1048576, 'CPU payload released');
  assert.equal(tex.image.tagName, undefined, 'bitmap/canvas dropped');
  assert.equal(tex.image.width, 2048, 'placeholder keeps resident dims');
  assert.equal(tex.version, 0, 'empty payload never re-uploads');
  assert.equal(tex.userData.restore191.kind, 'lunx-upper-v60');
  assert.equal(tex.userData.restore191.hash, 'h-upper');
  assert.equal(A.releasedReport191().released, 1);
});

test('census235 RGBA fallback booster 4096 tiers to 1024', async () => {
  const A = loadAssets();
  A.setRenderer({ isWebGLRenderer: true, initTexture() {} });
  const tex = ordinary(4096); tex.source.data = tex.image;
  await A.stageUpload191([tex],
    () => ({ kind: 'lunx-booster-v60', hash: 'h-booster' }));
  const rep = A.vehicleTextureTierReport196();
  assert.equal(rep.dims[0].w, 1024);
  assert.equal(rep.dims[0].level, 2);
  assert.ok(rep.residentMiB < 5.4, 'booster far tier RGBA 1024 mipmapped ~5.33 MiB: ' + rep.residentMiB);
});

test('census235 placeholder ordinary texture still never registers (198)', async () => {
  const A = loadAssets();
  A.setRenderer({ isWebGLRenderer: true, initTexture() {} });
  const tex = { isTexture: true, isCompressedTexture: false, userData: {},
    image: { width: 4096, height: 4096 },
    source: { data: { width: 4096, height: 4096 } }, mipmaps: [],
    format: 1023, type: 5121, colorSpace: '', dispose() {} };
  const st = await A.stageUpload191([tex],
    () => ({ kind: 'lunx-upper-v60', hash: 'h' }));
  assert.equal(A.vehicleTextureTierReport196().textures, 0,
    'non-drawable placeholder cannot tier-slice = no register, no reparse loop');
  assert.equal(st.releasedBytes, 0, 'only-copy placeholder is never dropped');
});

test('census235 index restore address when dedupe hashes unavailable', async () => {
  const A = loadAssets({ crypto: {} });
  A.setRenderer({ isWebGLRenderer: true, initTexture() {} });
  const tex = ordinary(4096); tex.source.data = tex.image;
  await A.stageUpload191([tex],
    () => ({ kind: 'lunx-upper-v60', hash: null, imageIndex235: 25 }));
  assert.equal(A.vehicleTextureTierReport196().dims[0].w, 2048);
  assert.equal(tex.userData.restore191.imageIndex235, 25);
  assert.equal(tex.userData.restore191.hash, null);
  assert.equal(A.releasedReport191().released, 1);
});

test('census235 wiring: fallback named in status, diag harness secure', () => {
  const assets = read('lunx-assets.js');
  assert.match(assets, /census235: admission failure used to be silent/);
  assert.match(assets, /KTX2 admission refused, original RGBA packages/);
  assert.match(assets, /releaseCpuOrdinary235/);
  for (const f of ['app.js', 'simulation-app.js']) {
    assert.match(read(f), /gpuFallback:L\?\.gpuFallback\|\|null/,
      f + ' status exposes gpuFallback');
    assert.match(read(f), /gpuAdmissionReport235/, f + ' status exposes admission');
  }
  assert.match(read('census235/diag.mjs'),
    /unsafely-treat-insecure-origin-as-secure=http:\/\/universe\.local/,
    'census diag harness must run a secure origin or it measures the RGBA fallback');
});
