/* deep-local-197 child B: vehicle 4096 tier restore actually
 * uploads + census prices the resident tier; distance-only poll.
 * 196 faults: (1) texBytes191 priced stale gpuBytes191 before the
 * mip chain, so a full-4096 restore re-stored the far price and
 * census never moved; (2) needsUpdate alone cannot resize an
 * immutable WebGL2 texStorage texture in three r180 (allocate
 * only on first upload/forceUpload) — upgrade sub-imaged 4096
 * into 2048 storage and stayed far on GPU; (3) tier fired only on
 * camera-mode select, zoom never upgraded/released; (4) a tier
 * request mid-swap was dropped. Local only, no push. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function loadAssets(search = '') {
  const ctx = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search },
    navigator: { userAgent: 'node' }, document: { getElementById: () => null } };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  return ctx.window.LunxAssets;
}
const mip = (w, bytes) => ({ width: w, height: w, data: { byteLength: bytes } });
function fakeVehicleTex() {
  return { isTexture: true, isCompressedTexture: true, userData: {},
    image: { width: 4096, height: 4096 }, source: { data: null },
    mipmaps: [mip(4096, 16000000), mip(2048, 4000000), mip(1024, 1000000)],
    format: 33776, type: 5121, colorSpace: '', version: 0, disposed: 0,
    set needsUpdate(v) { if (v) this.version++; },
    dispose() { this.disposed++; } };
}

test('197 booster far tier: sliced to 1024 before upload, census prices resident chain', async () => {
  const A = loadAssets();
  const uploads = [];
  A.setRenderer({ isWebGLRenderer: true,
    initTexture(tex) { uploads.push(tex.mipmaps[0]?.width); } });
  const tex = fakeVehicleTex();
  const addr = { kind: 'lunx-booster-v60-gpu-candidate', hash: 'h1' };
  const r = await A.stageUpload191([tex], () => addr);
  assert.equal(r.uploaded, 1);
  assert.deepEqual(uploads, [1024], 'booster first upload is 1024 far tier at >=60m framing, not 4096');
  assert.equal(tex.image.width, 1024);
  assert.equal(tex.mipmaps.length, 0, 'CPU mips released after upload');
  assert.equal(tex.userData.gpuBytes191, 1000000,
    'gpuBytes prices resident 1024 chain, not authored 4096');
  const rep = A.vehicleTextureTierReport196();
  assert.equal(rep.level, 2);
  assert.equal(rep.textures, 1);
  assert.equal(rep.residentMiB, Math.round(1000000 / 10485.76) / 100);
  assert.equal(rep.dims[0].w, 1024);
  assert.equal(rep.dims[0].level, 2);
  /* Re-staging the same texture must not reset level/re-slice. */
  await A.stageUpload191([tex], () => addr);
  assert.equal(A.vehicleTextureTierReport196().dims[0].level, 2);
  assert.equal(tex.userData.gpuBytes191, 1000000);
});

test('197 vehiclefull opt-out keeps full 4096 resident', async () => {
  const A = loadAssets('?vehiclefull=1');
  const uploads = [];
  A.setRenderer({ isWebGLRenderer: true,
    initTexture(tex) { uploads.push(tex.mipmaps[0]?.width); } });
  const tex = fakeVehicleTex();
  await A.stageUpload191([tex],
    () => ({ kind: 'lunx-upper-v60-gpu-candidate', hash: 'h2' }));
  assert.deepEqual(uploads, [4096]);
  assert.equal(tex.userData.gpuBytes191, 21000000);
  assert.equal(A.vehicleTextureTierReport196().level, 0);
});

test('197 wiring: dispose-before-upload, mip-first pricing, queue, poll', () => {
  const assets = read('lunx-assets.js');
  /* Mip chain outranks stale gpuBytes191. */
  assert.match(assets,
    /function texBytes191\(tex\)\{if\(Array\.isArray\(tex\?\.mipmaps\)/);
  /* Resized re-upload disposes (immutable texStorage) then uploads. */
  const re = assets.slice(assets.indexOf('function reuploadResized197'));
  assert.ok(re.indexOf('tex.dispose') < re.indexOf('initTexture'),
    'dispose before initTexture');
  assert.match(assets, /reuploadResized197\(tex\);\n\s+const address=/,
    'tier swap uses resized re-upload before CPU release');
  assert.match(assets, /desired recorded; finally re-runs mismatch/,
    'mid-swap opposite request queued, not dropped');
  assert.match(assets, /vehicleTier197Desired\[vehicleTier197Assembly/,
    'per-assembly desired tier, not global level only');
  assert.match(assets, /already tiered texture must not reset/);
  assert.match(assets, /isContextLost/, 'restore defers while context lost');
  assert.match(assets, /upload now \+ release CPU mips again/);
  assert.match(assets, /dim>target/, 'tier integrity self-heal by level');
  for (const f of ['simulation-app.js', 'app.js']) {
    const app = read(f);
    assert.match(app, /function lcVehicleTier197\(\)/, f);
    assert.match(app, /upperDist<16\)window\.LunxAssets\?\.setVehicleTextureTier196\?\.\(0,'upper'\)/, f + ' upper full only <16m');
    assert.match(app, /upperDist>=24\)window\.LunxAssets\?\.setVehicleTextureTier196\?\.\(1,'upper'\)/, f + ' upper far at default 24m framing');
    assert.match(app, /boosterDist<40\)window\.LunxAssets\?\.setVehicleTextureTier196\?\.\(0,'booster'\)/, f + ' booster close full');
    assert.match(app, /boosterDist>=66\)window\.LunxAssets\?\.setVehicleTextureTier196\?\.\(2,'booster'\)/, f + ' booster 1024 far tier');
    assert.match(app, /lcSiteEvict197/, f + ' site evict above 30km');
    assert.match(app, /evictRootTextures197/, f + ' pad evict before entry');
    assert.match(app, /evicted197/, f + ' census prices evicted 0');
    assert.match(app, /setInterval\(lcVehicleTier197,1000\)/, f + ' zoom poll');
    assert.doesNotMatch(app, /close196=\['dragon'/,
      f + ' distance-only, no mode forcing');
  }
});

test('197 evict root textures: address-only, census flag, kept otherwise', () => {
  const A = loadAssets();
  const mk = (addr) => ({ isTexture: true, isCompressedTexture: true,
    userData: addr ? { restore191: addr, gpuBytes191: 5000000 } : { gpuBytes191: 5000000 },
    image: { width: 2048, height: 2048 }, mipmaps: [], disposed: 0,
    dispose() { this.disposed++; } });
  const t1 = mk({ kind: 'launchpad-far1024-gpu-candidate', hash: 'p1' });
  const t2 = mk(null);
  const mesh = m => ({ material: { map: m }, children: [] });
  const root = { children: [mesh(t1), mesh(t2)] };
  const r = A.evictRootTextures197(root);
  assert.equal(r.evicted, 1);
  assert.equal(r.kept, 1, 'no restore address = never evict only copy');
  assert.equal(t1.disposed, 1);
  assert.equal(t1.userData.evicted197, true);
  assert.equal(t2.disposed, 0);
  assert.equal(A.evictRootTextures197(root).evicted, 0, 'idempotent');
  const assets = read('lunx-assets.js');
  assert.match(assets, /delete tex\.userData\.evicted197/,
    'restore clears evicted flag');
  assert.match(assets, /onlyEvicted197/,
    'low-altitude restore touches evicted only');
});
