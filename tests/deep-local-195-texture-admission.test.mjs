/* deep-local-195-A: distance texture admission. Pad/site scenery
 * admitted far1024 on every device (pad ground camera 55 m, site
 * view ~310 m: 2048 scenery maps already sample at <=1024 mip),
 * vehicle booster/upper full tier incl. 4096 maps (4K close),
 * admission once before first paint (no in-session swap/pop),
 * padfull=1 load-time opt-out, far failure -> full GPU package,
 * restore reloads exact admitted tier, staged upload unchanged.
 * Local only, headless. Stamp bump is the parent merge's job. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = (n) => readFileSync(new URL('../' + n, import.meta.url), 'utf8');
const assets = read('lunx-assets.js');

function helpers() {
  const seg = assets.slice(assets.indexOf('function sceneryFar1024_195'),
    assets.indexOf('\nfunction requestPersistence'));
  const ctx = vm.createContext({ URLSearchParams, location: { search: '' },
    V60_PARTITIONS: { site: { kind: 'lunx-site-v60' },
      booster: { kind: 'lunx-booster-v60' }, upper: { kind: 'lunx-upper-v60' } } });
  vm.runInContext(seg, ctx);
  return ctx;
}

test('195 admission: far1024 pad/site every device, vehicle full 4K', () => {
  const h = helpers();
  const q = (s) => new URLSearchParams(s);
  assert.equal(h.sceneryFar1024_195(q('')), true);
  assert.equal(h.sceneryFar1024_195(q('padfull=1')), false);
  assert.equal(h.sceneryKind195('launchpad', true, q('')),
    'launchpad-far1024-gpu-candidate');
  assert.equal(h.sceneryKind195('launchpad', true, q('padfull=1')),
    'launchpad-gpu-candidate');
  assert.equal(h.sceneryKind195('launchpad', false, q('')), 'launchpad');
  assert.equal(h.assemblyKind195('site', true, q('')),
    'lunx-site-v60-far1024-gpu-candidate');
  for (const id of ['booster', 'upper']) {
    assert.equal(h.assemblyKind195(id, true, q('')),
      `lunx-${id}-v60-gpu-candidate`, id + ' never admitted down');
    assert.equal(h.assemblyKind195(id, true, q('padfull=1')),
      `lunx-${id}-v60-gpu-candidate`);
    assert.equal(h.assemblyKind195(id, false, q('')), `lunx-${id}-v60`);
  }
  const rep = h.textureAdmission195(q(''));
  assert.equal(rep.vehicleTier, 'full-4k');
  assert.equal(rep.sceneryTier, 'far1024');
  assert.equal(rep.padCameraM, 55);
  assert.equal(rep.stagedUploadBatchMiB, 16);
  assert.equal(rep.swapInSession, false);
  assert.equal(h.textureAdmission195(q('padfull=1')).sceneryTier, 'full');
});

test('195 wiring: no constrained-only gate, fallback, exact restore, staged', () => {
  assert.doesNotMatch(assets, /memoryConstrainedDevice\(\)\?'launchpad-far1024/);
  assert.doesNotMatch(assets, /id==='site'&&memoryConstrainedDevice\(\)\)\?p\.kind\+'-far1024/);
  assert.match(assets, /let padKind=sceneryKind195\('launchpad',gpuCandidate\)/);
  assert.match(assets, /195 far1024 site admission failed, full GPU package/);
  assert.match(assets, /padKind='launchpad-gpu-candidate'/);
  assert.match(assets, /kindOverride195:kind,noFallback195:true/);
  assert.match(assets, /window\.__textureAdmission195/);
  /* Staged upload + CPU release address ride kind191 for far kinds. */
  assert.match(assets, /load\(await readParts\(padKind,progress\),T,\{kind191:padKind\}\)/);
  assert.match(assets, /stageUpload191\(collectTextures191\(g\.scene\)/);
  assert.match(assets, /batchBytes\+b>16\*1048576/);
  /* Partitioned progress total uses admitted (far) site bytes. */
  assert.match(assets, /GPU_CANDIDATES\[assemblyKind195\(id,true\)/);
});

function glb(kind) {
  const man = JSON.parse(read(`assets/models/${kind}/manifest.json`));
  const parts = man.parts.map((p) =>
    readFileSync(new URL(`../assets/models/${kind}/${p.path}`, import.meta.url)));
  const data = Buffer.concat(parts);
  assert.equal(data.subarray(0, 4).toString(), 'glTF');
  const jsonLen = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + jsonLen).toString());
  const binOff = 20 + jsonLen + 8;
  let megapx = 0, maxDim = 0, ktx2 = 0;
  for (const im of json.images) {
    const bv = json.bufferViews[im.bufferView];
    const o = binOff + (bv.byteOffset || 0);
    if (data[o] !== 0xab || data.subarray(o + 1, o + 4).toString() !== 'KTX') continue;
    const w = data.readUInt32LE(o + 20), hgt = data.readUInt32LE(o + 24);
    megapx += w * hgt; maxDim = Math.max(maxDim, w, hgt); ktx2++;
  }
  return { man, images: json.images.length, megapx: megapx / 1e6, maxDim, ktx2 };
}

test('195 packages: same images, far capped 1024, vehicle 4096 kept', () => {
  const padFull = glb('launchpad-gpu-candidate');
  const padFar = glb('launchpad-far1024-gpu-candidate');
  const siteFull = glb('lunx-site-v60-gpu-candidate');
  const siteFar = glb('lunx-site-v60-far1024-gpu-candidate');
  assert.equal(padFar.images, padFull.images, '80/80 pad images, no substitute');
  assert.equal(siteFar.images, siteFull.images, '49/49 site images');
  assert.equal(padFar.maxDim, 1024);
  assert.equal(siteFar.maxDim, 1024);
  assert.equal(padFull.maxDim, 2048);
  /* Authored-pixel saving: pad 170.9->67.1 Mpx, site 24.9->18.6 Mpx. */
  assert.ok(padFull.megapx - padFar.megapx > 100,
    `pad Mpx ${padFull.megapx.toFixed(1)}->${padFar.megapx.toFixed(1)}`);
  assert.ok(siteFull.megapx - siteFar.megapx > 5,
    `site Mpx ${siteFull.megapx.toFixed(1)}->${siteFar.megapx.toFixed(1)}`);
  assert.ok(padFar.man.bytes < padFull.man.bytes);
  assert.ok(siteFar.man.bytes < siteFull.man.bytes);
  for (const id of ['booster', 'upper']) {
    const v = glb(`lunx-${id}-v60-gpu-candidate`);
    assert.equal(v.maxDim, 4096, id + ' 4K close retained');
  }
});
