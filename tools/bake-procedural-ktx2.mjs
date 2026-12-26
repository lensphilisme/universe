/* Bake deterministic procedural material maps to KTX2 (192 residency).
 * Pixels come from the exact generator functions in the runtime modules:
 * this tool extracts each function by name from source and runs it with
 * stub THREE/document objects that capture the RGBA payload, so the bake
 * cannot drift from the generator fallback. Normal maps encode UASTC
 * (normal-map preset, zstd supercompression); albedo/roughness encode
 * ETC1S. CanvasTexture generators (flipY=true) bake a vertical flip so
 * the KTX2 (flipY=false) samples identically; DataTexture generators
 * (flipY=false) bake unflipped. Desktop-size payloads only: the phone
 * tier keeps its smaller generator maps at runtime (see lunx-assets
 * proceduralSet192 size guard).
 *
 * Encoder: ktx2-encoder (Basis Universal wasm, MIT). Not a repo
 * dependency; install in scratch and point the tool at it:
 *   mkdir /tmp/ktx2enc && cd /tmp/ktx2enc && npm i ktx2-encoder
 *   node tools/bake-procedural-ktx2.mjs --encoder /tmp/ktx2enc/node_modules/ktx2-encoder/dist/node/index.js
 * Output: assets/tex/proc192/<id>-<slot>.ktx2 + manifest.json with
 * per-file codec/dims/bytes and the RGBA->GPU byte accounting. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const encArg = process.argv.indexOf('--encoder');
let encodeToKTX2;
try {
  ({ encodeToKTX2 } = await import(encArg >= 0 ? process.argv[encArg + 1] : 'ktx2-encoder'));
} catch (e) {
  console.error('ktx2-encoder unavailable; install in scratch and pass --encoder <path>:', e.message);
  process.exit(2);
}

/* --- extract a top-level function declaration by name, brace-matched
 * with string/comment skipping (generators contain no template
 * literals with nested braces; fail loud if extraction looks wrong). */
function extractFn(src, name) {
  const at = src.indexOf(`function ${name}(`);
  if (at < 0) throw new Error(`generator ${name} not found`);
  let i = src.indexOf('{', at), depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j], n = src[j + 1];
    if (c === '/' && n === '/') { while (j < src.length && src[j] !== '\n') j++; continue; }
    if (c === '/' && n === '*') { j = src.indexOf('*/', j) + 1; continue; }
    if (c === "'" || c === '"' || c === '`') {
      j++;
      while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; }
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return src.slice(at, j + 1);
  }
  throw new Error(`generator ${name} unterminated`);
}
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const vehicleSrc = read('universe-vehicle-detail.js');
const cabinSrc = read('universe-cabin-hero.js');
const roadSrc = read('universe-road-materials.js');
const finishAt = vehicleSrc.indexOf('const FINISH=');
const FINISH = eval('(' + vehicleSrc.slice(finishAt + 13, vehicleSrc.indexOf('};', finishAt) + 1) + ')');

/* --- stubs capturing generator payloads at desktop size --- */
globalThis.window = { UniverseRuntime: { constrained: false } };
globalThis.document = {
  createElement: () => {
    const canvas = { width: 0, height: 0, _im: null,
      getContext: () => ({
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
        putImageData: im => { canvas._im = im; },
      }) };
    return canvas;
  },
};
class StubTex {
  constructor(image) { this.image = image; this.repeat = { set() {} }; }
}
const T = {
  DataTexture: class extends StubTex {
    constructor(data, w, h) { super({ data, width: w, height: h }); }
  },
  CanvasTexture: class extends StubTex {},
  RepeatWrapping: 1000, LinearFilter: 1006, LinearMipmapLinearFilter: 1008,
  RGBAFormat: 1023, SRGBColorSpace: 'srgb',
};
function loadFns(src, names, extra = '') {
  const code = extra + names.map(n => extractFn(src, n)).join('\n') +
    `\nreturn {${names.join(',')}};`;
  return new Function('FINISH', code)(FINISH);
}
const vehicle = loadFns(vehicleSrc, ['maps', 'textureSet', 'shieldFinishMaps']);
const cabin = loadFns(cabinSrc, ['micro']);
const road = loadFns(roadSrc, ['random', 'texture', 'detailMaps', 'concreteMaps']);

/* Trunk photovoltaic laminate + road gravel shoulder maps are inline
 * loops in their dressing functions; replicated verbatim here (the
 * only replicated generators — keep in sync with trunkTiles/dressRoad). */
function trunkSolar() {
  const n = 256, p = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const edge = i < 3 || j < 3 || i >= n - 3 || j >= n - 3, grid = i % 32 === 0, bus = j === 85 || j === 171, noise = ((i * 13 + j * 29) % 17) - 8;
    const v = edge ? 26 : bus ? 45 : grid ? 19 : 0;
    /*217 sync with runtime trunkTiles dark-navy laminate; the stale
     * bright-blue replication baked the blue trunk tiles seen in orbit*/
    p.set([9 + v * .6 + noise, 15 + v * .7 + noise, 29 + v + noise, 255], (j * n + i) * 4);
  }
  return { map: new T.DataTexture(p, n, n) };
}
function roadGravel() {
  const r = road.random(6482), n = 256, data = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < n * n; i++) { const v = 94 + r() * 62; data.set([v + 17, v + 9, v, 255], i * 4); }
  return { map: { image: { _im: { data }, width: n, height: n } } };
}

const FAMILIES = [
  ['sand', [196, 178, 140], [150, 128, 96], 235], ['scrub', [112, 116, 78], [70, 78, 48], 250],
  ['gravel', [150, 146, 138], [96, 94, 90], 242], ['dirt', [156, 132, 104], [104, 84, 62], 248],
  ['drygrass', [168, 158, 104], [116, 110, 66], 252]];
/* id, set, flipBaked (canvas flipY=true), expected size */
const SETS = [];
for (const kind of Object.keys(FINISH)) SETS.push([`vehicle-${kind}`, () => vehicle.textureSet(T, kind), false, 512]);
SETS.push(['vehicle-legacy-paint', () => vehicle.maps(T, 'paint'), true, 512]);
SETS.push(['vehicle-legacy-metal', () => vehicle.maps(T, 'metal'), true, 512]);
SETS.push(['vehicle-shield', () => vehicle.shieldFinishMaps(T), false, 1024]);
SETS.push(['vehicle-trunk-solar', trunkSolar, false, 256]);
for (const kind of ['fabric', 'fabricInsert', 'webbing', 'metal', 'floor', 'liner', 'panel', 'utility', 'windowFrame', 'seal', 'fascia', 'bezel', 'trim'])
  SETS.push([`cabin-${kind}`, () => cabin.micro(T, kind), false, 512]);
FAMILIES.forEach(([name, base, speck, rough], i) =>
  SETS.push([`road-${name}`, () => road.detailMaps(T, 900 + i * 37, base, speck, rough), true, 256]));
SETS.push(['road-shoulder', () => road.detailMaps(T, 1207, [152, 146, 136], [98, 95, 90], 242), true, 256]);
SETS.push(['road-concrete', () => road.concreteMaps(T), true, 512]);
SETS.push(['road-gravel', roadGravel, true, 256]);

const outDir = path.join(root, 'assets/tex/proc192');
fs.mkdirSync(outDir, { recursive: true });
const manifest = { generatedBy: 'tools/bake-procedural-ktx2.mjs', codec: { normalMap: 'UASTC', map: 'ETC1S', roughnessMap: 'ETC1S' }, files: {} };
let totalFile = 0, totalRgbaGpu = 0;
for (const [id, make, flip, size] of SETS) {
  const set = make();
  for (const slot of ['map', 'normalMap', 'roughnessMap']) {
    const tex = set[slot];
    if (!tex) continue;
    const img = tex.image, data = img.data || img._im?.data;
    const w = img.width, h = img.height;
    if (!data || w !== size || h !== size) throw new Error(`${id} ${slot}: expected ${size}x${size} payload, got ${w}x${h}`);
    const normal = slot === 'normalMap', srgb = slot === 'map';
    const out = await encodeToKTX2(new Uint8Array(data), {
      isUASTC: normal, isNormalMap: normal, isPerceptual: srgb,
      isSetKTX2SRGBTransferFunc: srgb, isYFlip: flip,
      needSupercompression: normal, generateMipmap: true,
      qualityLevel: 160, compressionLevel: 2, uastcLDRQualityLevel: 2,
      imageDecoder: async () => ({ data: new Uint8Array(data), width: w, height: h }),
    });
    const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
    const scheme = dv.getUint32(44, true), levels = dv.getUint32(40, true);
    if (dv.getUint32(20, true) !== w || dv.getUint32(24, true) !== h) throw new Error(`${id} ${slot}: header dims`);
    if (scheme !== (normal ? 2 : 1)) throw new Error(`${id} ${slot}: scheme ${scheme}`);
    const file = `${id}-${slot}.ktx2`;
    fs.writeFileSync(path.join(outDir, file), out);
    const rgbaGpu = Math.round(w * h * 4 * 4 / 3);
    /* Transcoded GPU estimate: UASTC->ASTC/BC7 8bpp, ETC1S->ETC2 4bpp
     * (KTX2Loader may pick ASTC for ETC1S where available: 8bpp). */
    const gpuEst = Math.round(w * h * (normal ? 1 : 0.5) * 4 / 3);
    manifest.files[file] = { id, slot, width: w, height: h, levels, scheme, flipBaked: flip, fileBytes: out.length, rgbaGpuBytes: rgbaGpu, gpuEstBytes: gpuEst };
    totalFile += out.length; totalRgbaGpu += rgbaGpu;
    console.log(file, out.length, 'B scheme', scheme, 'levels', levels);
  }
}
manifest.totals = { files: Object.keys(manifest.files).length, fileBytes: totalFile, rgbaGpuBytes: totalRgbaGpu };
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('TOTAL', manifest.totals);
