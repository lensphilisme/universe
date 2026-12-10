// build-flame-plume-glb.mjs — build assets/flame-plume.glb, the 3D plume
// geometry for the merged fire (BlendSwap "Thrusters and Engine Flames"
// blend 14155, adapted to the sim's single merged column).
//
// WHY THIS EXISTS: the BlendSwap .blend itself is login-gated — the direct
// download returns a "Sign in to download" page, and a generic subagent
// cannot use a browser or create an account. The parent must arrange the
// browser download of the real BlendSwap file if the user wants the exact
// asset. This script builds the EQUIVALENT geometry to the BlendSwap spec
// (conical meshes with a displace modifier and alpha flame texturing),
// so the merge architecture is real and testable now:
//   - 3 conical plume meshes (outer / core / sheath), unit height,
//     centred at the origin, uv.y = 1 at the nozzle (top) and 0 at the
//     tip (bottom) — the same layout as THREE.CylinderGeometry, so the
//     meshes drop into universe-flame.js's shader plume without change;
//   - baked radial displacement (a static displace modifier) so the cone
//     wall is irregular, growing toward the tip;
//   - one flame alpha texture (PNG, RGBA) with the white-yellow ->
//     orange -> deep-red gradient and the 11 Mach-diamond bright bands
//     at the measured 4.7 m spacing baked in.
// The GLB carries the flame texture + transparency (alphaMode BLEND,
// doubleSided). The sim loads it with UniverseFlame.attachPlumeGLB and
// uses its texture as the video-slot surface until the real ProductionCrate
// exhaust video arrives (pending the user's ProductionCrate sign-in).
//
// Run:  node tools/build-flame-plume-glb.mjs
// Output: assets/flame-plume.glb  (plus a JSON validation printout)

import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'flame-plume.glb');

/* --- deterministic value noise (for the baked displacement) --- */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x, y) {
  return 0.5 * vnoise(x, y) + 0.3 * vnoise(x * 2.13, y * 2.13) + 0.2 * vnoise(x * 4.31, y * 4.31);
}

/* --- cone geometry, CylinderGeometry layout, baked displacement --- *
 * radiusTop / radiusBottom / radialSegments / heightSegments match the
 * sim's plume cones (universe-flame.js createPlume). uv.y = 1 at the
 * nozzle (top), 0 at the tip (bottom). The wall is displaced radially
 * by fbm noise + a low-frequency lobe, amplitude growing toward the
 * tip — the BlendSwap "displace modifier", baked into the mesh. */
function coneGeometry(radiusTop, radiusBottom, radialSegments, heightSegments, seed) {
  const rows = heightSegments + 1, cols = radialSegments + 1;
  const pos = [], nrm = [], uv = [], idx = [];
  const slope = radiusBottom - radiusTop; // normal.y component (unnormalised)
  const nLen = Math.sqrt(1 + slope * slope);
  for (let r = 0; r < rows; r++) {
    const t = r / heightSegments; // 0 at nozzle (top), 1 at tip (bottom)
    const axial = 1 - t; // 1 at nozzle, 0 at tip (matches the shader)
    const y = 0.5 - t; // +0.5 top, -0.5 bottom
    const baseR = radiusTop + (radiusBottom - radiusTop) * t;
    const tipness = 1 - axial;
    for (let c = 0; c < cols; c++) {
      const theta = (c / radialSegments) * Math.PI * 2;
      const sn = Math.sin(theta), cs = Math.cos(theta);
      // Baked displacement: fbm + a low-frequency lobe, growing to tip.
      const n1 = fbm2(cs * 1.6 + axial * 2.5 + seed, sn * 1.6 + seed * 1.7);
      const n2 = fbm2(cs * 3.4 + axial * 6.0 + seed * 2.3, sn * 3.4 + seed);
      const lobe = Math.sin(theta * 2 + seed * 1.7 + axial * 3.0);
      let disp = (n1 - 0.5) * 0.30 + (n2 - 0.5) * 0.16 + lobe * 0.07 * tipness;
      disp *= (0.25 + 0.75 * tipness); // tight at the nozzle, torn at the tip
      const radius = Math.max(baseR * 0.25, baseR * (1 + disp));
      pos.push(radius * sn, y, radius * cs);
      nrm.push(sn / nLen, slope / nLen, cs / nLen);
      uv.push(c / radialSegments, axial);
    }
  }
  for (let r = 0; r < heightSegments; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c, b = r * cols + c + 1;
      const d = (r + 1) * cols + c, e = (r + 1) * cols + c + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nrm),
    uvs: new Float32Array(uv), indices: new Uint16Array(idx) };
}

/* --- flame texture PNG (RGBA), 256 x 512 --- *
 * Orientation (glTF UV: v=0 is the TOP row of the image, v=1 the BOTTOM;
 * the shader's axial = vUv.y is 1 at the nozzle): image row 0 (top) is
 * the TIP (deep red, faint) and row H-1 (bottom) is the NOZZLE
 * (white-yellow, opaque). Mach-diamond bright bands are baked at the
 * measured 4.7 m spacing: 11 knots over the core, so the band pattern
 * matches the shader's sin(axial * 11 * 2PI) peaks. */
function flameTexturePNG(W, H) {
  const raw = Buffer.alloc(H * (1 + W * 4));
  const knots = 11;
  for (let r = 0; r < H; r++) {
    const axial = r / (H - 1); // 0 = tip (top row), 1 = nozzle (bottom row)
    const tipness = 1 - axial;
    // Gradient: deep red tip -> orange -> yellow -> white-yellow nozzle.
    let cr, cg, cb;
    if (axial < 0.35) { const t = axial / 0.35; cr = 0.75 + 0.25 * t; cg = 0.08 + 0.30 * t; cb = 0.0; }
    else if (axial < 0.65) { const t = (axial - 0.35) / 0.30; cr = 1.0; cg = 0.38 + 0.42 * t; cb = 0.0 + 0.05 * t; }
    else if (axial < 0.88) { const t = (axial - 0.65) / 0.23; cr = 1.0; cg = 0.80 + 0.15 * t; cb = 0.05 + 0.10 * t; }
    else { const t = (axial - 0.88) / 0.12; cr = 1.0; cg = 0.95 + 0.03 * t; cb = 0.15 + 0.65 * t; }
    // Mach-diamond bands: bright peaks, dark gaps, strongest mid-plume.
    let knot = 0;
    if (knots > 0) {
      const ph = axial * knots * Math.PI * 2;
      knot = Math.pow(0.5 + 0.5 * Math.sin(ph), 9);
      const gate = Math.max(0, Math.min(1, (axial - 0.30) / 0.25)) * (1 - Math.max(0, Math.min(1, (axial - 0.82) / 0.16)));
      knot *= gate;
    }
    const bright = 1 + 0.8 * knot;
    // Alpha: opaque at the nozzle, fading toward the tip (ragged tail).
    const alphaBase = 0.25 + 0.70 * Math.pow(axial, 0.7);
    raw[r * (1 + W * 4)] = 0; // filter: none
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const m = fbm2(u * 5 + axial * 7, axial * 3.1);
      const m2 = fbm2(u * 2 + 1.3, axial * 2.5);
      const t = 0.42 * m + 0.28 * m2 + 0.30 * fbm2(u * 2, axial * 2);
      const a = Math.max(0, Math.min(1, alphaBase * (0.55 + 0.75 * t) * (0.85 + 0.15 * knot)));
      const o = (r * (1 + W * 4)) + 1 + x * 4;
      raw[o] = Math.max(0, Math.min(255, Math.round(cr * bright * (0.55 + 0.70 * t) * 255)));
      raw[o + 1] = Math.max(0, Math.min(255, Math.round(cg * bright * (0.55 + 0.70 * t) * 255)));
      raw[o + 2] = Math.max(0, Math.min(255, Math.round(cb * bright * (0.55 + 0.70 * t) * 255)));
      raw[o + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
    }
  }
  return encodePNG(W, H, raw);
}

/* Minimal PNG encoder (Node zlib for IDAT, hand-rolled CRC32). */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(W, H, rawRGBA) {
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(rawRGBA, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

/* --- glTF 2.0 builder (single BIN chunk) --- */
function buildGLB() {
  const meshes = [
    { name: 'flame plume outer', radiusTop: 0.45, radiusBottom: 1.0, radial: 32, height: 24, seed: 0 },
    { name: 'flame plume core', radiusTop: 0.42, radiusBottom: 1.0, radial: 24, height: 16, seed: 7.3 },
    { name: 'flame plume sheath', radiusTop: 0.50, radiusBottom: 1.15, radial: 24, height: 16, seed: 3.1 },
  ];
  const geos = meshes.map(m => coneGeometry(m.radiusTop, m.radiusBottom, m.radial, m.height, m.seed));
  const texPNG = flameTexturePNG(256, 512);

  // Lay out the BIN: per mesh POSITION, NORMAL, TEXCOORD_0, indices, then the PNG.
  const binParts = [];
  const bufferViews = [];
  const accessors = [];
  let offset = 0;
  const align = n => (n + 3) & ~3;
  function pushBufferView(bytes, target) {
    const pad = align(bytes.length) - bytes.length;
    const bv = { buffer: 0, byteOffset: offset, byteLength: bytes.length };
    if (target !== undefined) bv.target = target;
    bufferViews.push(bv);
    binParts.push(bytes);
    if (pad) binParts.push(Buffer.alloc(pad));
    offset += align(bytes.length);
    return bufferViews.length - 1;
  }
  function accessorFor(bvIndex, componentType, count, type, min, max) {
    const a = { bufferView: bvIndex, componentType, count, type };
    if (min) a.min = min;
    if (max) a.max = max;
    accessors.push(a);
    return accessors.length - 1;
  }
  function minMax3(arr) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < arr.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        if (arr[i + k] < mn[k]) mn[k] = arr[i + k];
        if (arr[i + k] > mx[k]) mx[k] = arr[i + k];
      }
    }
    return [mn, mx];
  }
  const meshDefs = [];
  geos.forEach((g, i) => {
    const posBv = pushBufferView(Buffer.from(g.positions.buffer, g.positions.byteOffset, g.positions.byteLength), 34962);
    const nrmBv = pushBufferView(Buffer.from(g.normals.buffer, g.normals.byteOffset, g.normals.byteLength), 34962);
    const uvBv = pushBufferView(Buffer.from(g.uvs.buffer, g.uvs.byteOffset, g.uvs.byteLength), 34962);
    const idxBv = pushBufferView(Buffer.from(g.indices.buffer, g.indices.byteOffset, g.indices.byteLength), 34963);
    const [mn, mx] = minMax3(g.positions);
    const posAcc = accessorFor(posBv, 5126, g.positions.length / 3, 'VEC3', mn, mx);
    const nrmAcc = accessorFor(nrmBv, 5126, g.normals.length / 3, 'VEC3');
    const uvAcc = accessorFor(uvBv, 5126, g.uvs.length / 2, 'VEC2');
    const idxAcc = accessorFor(idxBv, 5123, g.indices.length, 'SCALAR');
    meshDefs.push({ name: meshes[i].name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: nrmAcc, TEXCOORD_0: uvAcc }, indices: idxAcc, material: i }] });
  });
  const imgBv = pushBufferView(texPNG);
  const doc = {
    asset: { version: '2.0', generator: 'build-flame-plume-glb.mjs (BlendSwap-equivalent plume)' },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2] }],
    nodes: meshes.map((m, i) => ({ mesh: i, name: m.name })),
    meshes: meshDefs,
    materials: meshes.map(m => ({
      name: m.name,
      pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 },
      alphaMode: 'BLEND', doubleSided: true,
    })),
    textures: [{ source: 0, sampler: 0 }],
    images: [{ mimeType: 'image/png', bufferView: imgBv }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    accessors, bufferViews,
    buffers: [{ byteLength: offset }],
  };
  const json = Buffer.from(JSON.stringify(doc));
  const jsonPad = align(json.length) - json.length;
  const bin = Buffer.concat(binParts);
  const total = 12 + 8 + json.length + jsonPad + 8 + bin.length;
  const out = Buffer.alloc(total);
  let o = 0;
  out.write('glTF', o); o += 4;
  out.writeUInt32LE(2, o); o += 4;
  out.writeUInt32LE(total, o); o += 4;
  out.writeUInt32LE(json.length + jsonPad, o); o += 4;
  out.writeUInt32LE(0x4E4F534A, o); o += 4; // 'JSON'
  json.copy(out, o); o += json.length;
  out.fill(0x20, o, o + jsonPad); o += jsonPad;
  out.writeUInt32LE(bin.length, o); o += 4;
  out.writeUInt32LE(0x004E4942, o); o += 4; // 'BIN\0'
  bin.copy(out, o); o += bin.length;
  return { glb: out, doc, texBytes: texPNG.length, verts: geos.map(g => g.positions.length / 3) };
}

const { glb, doc, texBytes, verts } = buildGLB();
writeFileSync(OUT, glb);
console.log(JSON.stringify({
  file: OUT, bytes: glb.length, texBytes,
  meshes: doc.meshes.map(m => m.name),
  vertices: verts, triangles: verts.map((v, i) => (doc.meshes[i].primitives[0].indices !== undefined ? null : null)),
  materials: doc.materials.length, alphaMode: doc.materials[0].alphaMode,
}, null, 2));
