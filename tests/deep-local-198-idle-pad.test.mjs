/* deep-local-198 idle pad refresh (owner: simulation refreshes itself
 * after 4-5 s, no clicks). Root cause class: the 1 s vehicle-tier
 * poll could re-read + re-parse a whole 37-78 MB vehicle package
 * every second forever when a tier swap could never clear its
 * mismatch predicate:
 *  (1) an ordinary (PNG-fallback) upper 4096 texture has no mip
 *      chain to slice, yet registered at level=want with image dim
 *      4096 > target 2048 — todo on every poll;
 *  (2) a swap whose image hash is missing from the fresh parse, or
 *      whose readParts/parse throws, left level unchanged — todo
 *      on every poll, no backoff.
 * Each retry stacks a full package blob + GLB parse + transcode on
 * top of pad residency; on the phone that is the idle tab kill /
 * refresh seconds after pad entry. Fix: register only textures
 * whose resident mip chain can actually reach the far tier, mark
 * missing-hash/slice failures per wanted level, and back off a
 * failed kind for 30 s (desired change retries immediately).
 * Poll also holds while assets are still loading, and warmup
 * compiles at most 1 per 250 ms on constrained devices so idle
 * pad work never stacks bursts. Local only, no push. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function loadAssets(fetchImpl) {
  const ctx = { console, performance, URL, URLSearchParams, setTimeout, clearTimeout,
    location: { href: 'https://example.test/', search: '' },
    navigator: { userAgent: 'node' }, document: { getElementById: () => null },
    fetch: fetchImpl, AbortController, Blob, crypto: globalThis.crypto };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('lunx-assets.js'), ctx);
  return ctx.window.LunxAssets;
}
const mip = w => ({ width: w, height: w, data: { byteLength: w * w } });

test('198 PNG-fallback upper texture never registers for tier slicing', async () => {
  let fetches = 0;
  const A = loadAssets(async () => { fetches++; throw Error('no net in test'); });
  A.setRenderer({ isWebGLRenderer: true, initTexture() {} });
  const tex = { isTexture: true, isCompressedTexture: false, userData: {},
    image: { width: 4096, height: 4096 },
    source: { data: { width: 4096, height: 4096 } }, mipmaps: [],
    format: 1023, type: 5121, colorSpace: '', dispose() {} };
  await A.stageUpload191([tex], () => ({ kind: 'lunx-upper-v60', hash: 'h' }));
  assert.equal(A.vehicleTextureTierReport196().textures, 0,
    'no mip chain to slice = not tier-registered (was: level=want, dim>target forever)');
  for (let i = 0; i < 3; i++) await A.setVehicleTextureTier196(1, 'upper');
  assert.equal(fetches, 0, 'idle poll must not re-read the upper package');
  assert.equal(A.vehicleTextureTierReport196().upgradeFailures, 0);
});

test('198 failed tier swap backs off instead of reparsing every poll', async () => {
  let fetches = 0;
  const A = loadAssets(async () => { fetches++; throw Error('boom'); });
  A.setRenderer({ isWebGLRenderer: true, initTexture() {} });
  const tex = { isTexture: true, isCompressedTexture: true, userData: {},
    image: { width: 4096, height: 4096 }, source: { data: null },
    mipmaps: [mip(4096), mip(2048), mip(1024)],
    format: 33776, type: 5121, colorSpace: '', dispose() {} };
  await A.stageUpload191([tex],
    () => ({ kind: 'lunx-booster-v60-gpu-candidate', hash: 'h1' }));
  assert.equal(A.vehicleTextureTierReport196().dims[0].w, 1024, 'far tier resident');
  /* Close view wants full 4096: swap needs the package; it fails. */
  await A.setVehicleTextureTier196(0, 'booster');
  const afterFirst = fetches;
  assert.ok(afterFirst > 0, 'first close-view swap attempts the package read');
  assert.ok(A.vehicleTextureTierReport196().upgradeFailures >= 1);
  for (let i = 0; i < 3; i++) await A.setVehicleTextureTier196(0, 'booster');
  assert.equal(fetches, afterFirst,
    'repeat polls inside backoff must not re-read/re-parse the package');
  const rep = A.vehicleTextureTierReport196();
  assert.ok(rep.tierBackoffKinds >= 1, 'backoff is reported, not silent');
});

test('198 wiring: poll holds during asset load, warmup throttled on constrained', () => {
  const assets = read('lunx-assets.js');
  assert.match(assets, /198 idle-pad/, 'fix is labelled in assets');
  assert.match(assets, /vehicleTier197FailAt/, 'per-kind failure backoff');
  assert.match(assets, /failedWant/, 'missing-hash failure marked per wanted level');
  for (const f of ['simulation-app.js', 'app.js']) {
    const app = read(f);
    /*198 merge: builder strips block comments from the generated
     * bundle, so assert the guard code in both, label in source. */
    assert.match(app, /_L198\?\.assetLoading\)return;/,
      f + ' tier poll holds while pad assets still loading');
    if (f === 'app.js') assert.match(app, /198 idle-pad:.*assetLoading/s);
    assert.match(app, /__warmupPumpAt198/,
      f + ' warmup compile throttled on constrained devices');
  }
});
