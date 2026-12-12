#!/usr/bin/env node
// Generate optional gzip "transport" copies of the launch assembly parts.
//
// The runtime (lunx-assets.js: transportEntry/readGzipPart) already knows how
// to fetch `part-XXX.bin.gz` instead of `part-XXX.bin` when the manifest part
// carries `transport: {encoding:'gzip', path:'part-XXX.bin.gz', size}`, inflate
// it with DecompressionStream, and verify the inflated bytes against the
// part's size + SHA-256 before use. Any failure falls back to the raw part.
// This tool is the missing producer of those .gz files and manifest entries.
//
// Usage:
//   node tools/make-gzip-transport.mjs [--dry-run|--check] [--json]
//                                      [--root <assets/models dir>]
//                                      [assembly ...]
//
//   (no flag)   gzip every part (level 9, mtime 0), verify the inflated
//               SHA-256/size against the manifest, write part-XXX.bin.gz
//               beside each part and add/replace its transport entry.
//   --dry-run   measure only: same verification, writes nothing.
//   --check     verify existing .gz files + transport entries against the
//               manifest; writes nothing. Fails if a beneficial transport
//               copy is missing or does not inflate to the manifest hash.
//
// A part whose gzip is not smaller than the raw part gets no transport entry
// (transportEntry() would reject size >= part.size anyway) and no .gz file.
// Re-running is idempotent: deterministic gzip (level 9, mtime 0, no stored
// filename) produces byte-identical .gz files and manifest entries.
// Refuses to touch an assembly whose part bytes do not match the manifest
// size/SHA-256: all parts are verified before anything is written.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, renameSync, existsSync} from 'node:fs';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync, gunzipSync} from 'node:zlib';

export const ASSEMBLIES = ['lunx-site-v60', 'lunx-booster-v60', 'lunx-upper-v60', 'launchpad'];

export const sha256hex = (buf) => createHash('sha256').update(buf).digest('hex');

// Deterministic: fixed level, zero mtime, no original filename stored.
export const gzipPart = (buf) => gzipSync(buf, {level: 9, mtime: 0});

function validateManifest(manifest, dir) {
  if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.parts) || !manifest.parts.length)
    throw new Error(`${dir}: invalid manifest (need version 1 and non-empty parts)`);
  const seen = new Set();
  let declared = 0;
  for (const p of manifest.parts) {
    if (!p || !/^part-\d{3}\.bin$/.test(p.path) || !Number.isSafeInteger(p.size) || p.size <= 0 ||
        !/^[a-f0-9]{64}$/.test(p.sha256) || seen.has(p.path))
      throw new Error(`${dir}: invalid part entry ${JSON.stringify(p)}`);
    seen.add(p.path);
    declared += p.size;
  }
  if (Number.isSafeInteger(manifest.bytes) && declared !== manifest.bytes)
    throw new Error(`${dir}: parts sum ${declared} != manifest bytes ${manifest.bytes}`);
  return manifest;
}

// Read + verify one raw part against its manifest entry. Throws on mismatch.
function readVerifiedPart(dir, p) {
  const raw = readFileSync(join(dir, p.path));
  if (raw.length !== p.size)
    throw new Error(`${dir}/${p.path}: size ${raw.length} != manifest ${p.size}; refusing`);
  const hash = sha256hex(raw);
  if (hash !== p.sha256)
    throw new Error(`${dir}/${p.path}: sha256 ${hash} != manifest ${p.sha256}; refusing`);
  return raw;
}

// Inflate a gzip buffer and verify it is exactly the manifest part.
function verifyInflated(gz, p, label) {
  let inflated;
  try { inflated = gunzipSync(gz); } catch (e) { throw new Error(`${label}: gunzip failed: ${e.message}`); }
  if (inflated.length !== p.size)
    throw new Error(`${label}: inflated size ${inflated.length} != manifest ${p.size}`);
  const hash = sha256hex(inflated);
  if (hash !== p.sha256)
    throw new Error(`${label}: inflated sha256 ${hash} != manifest ${p.sha256}`);
  return inflated;
}

const transportFor = (p, gzSize) => ({encoding: 'gzip', path: p.path + '.gz', size: gzSize});

// Process one assembly directory. mode: 'write' | 'dry-run' | 'check'.
// Returns {name, dir, rawBytes, wireBytes, gzBytes, parts:[{path,rawSize,gzSize,transport}]}.
// wireBytes counts what a transport-capable client downloads: gz where a
// transport entry exists, raw where gzip does not help.
export function processAssembly(dir, {mode = 'write', name = dir} = {}) {
  const manifestPath = join(dir, 'manifest.json');
  const manifest = validateManifest(JSON.parse(readFileSync(manifestPath, 'utf8')), dir);

  // Phase 1: verify everything, compute everything, write nothing.
  const results = manifest.parts.map((p) => {
    const raw = readVerifiedPart(dir, p);
    if (mode === 'check') {
      const t = p.transport;
      if (!t) {
        // Only acceptable when gzip would not help (no entry is generated then).
        const gzSize = gzipPart(raw).length;
        if (gzSize < p.size)
          throw new Error(`${dir}/${p.path}: missing transport entry (gzip would be ${gzSize} < ${p.size})`);
        return {path: p.path, rawSize: p.size, gzSize, transport: false};
      }
      if (t.encoding !== 'gzip' || t.path !== p.path + '.gz' ||
          !Number.isSafeInteger(t.size) || t.size <= 0 || t.size >= p.size)
        throw new Error(`${dir}/${p.path}: malformed transport entry ${JSON.stringify(t)}`);
      const gzPath = join(dir, t.path);
      if (!existsSync(gzPath)) throw new Error(`${dir}/${t.path}: transport file missing`);
      const gz = readFileSync(gzPath);
      if (gz.length !== t.size)
        throw new Error(`${dir}/${t.path}: size ${gz.length} != transport size ${t.size}`);
      verifyInflated(gz, p, `${dir}/${t.path}`);
      return {path: p.path, rawSize: p.size, gzSize: gz.length, transport: true};
    }
    const gz = gzipPart(raw);
    verifyInflated(gz, p, `${dir}/${p.path}.gz (generated)`);
    return {path: p.path, rawSize: p.size, gzSize: gz.length, transport: gz.length < p.size, gz};
  });

  // Phase 2: write (generate mode only). .gz files first, manifest last via
  // tmp+rename, so a crash never leaves a manifest pointing at missing files.
  if (mode === 'write') {
    let changed = false;
    manifest.parts.forEach((p, i) => {
      const r = results[i];
      if (r.transport) {
        writeFileSync(join(dir, p.path + '.gz'), r.gz);
        const entry = transportFor(p, r.gzSize);
        if (JSON.stringify(p.transport) !== JSON.stringify(entry)) { p.transport = entry; changed = true; }
      } else if (p.transport) {
        delete p.transport; // gzip no longer helps; drop the stale entry
        changed = true;
      }
    });
    if (changed) {
      const tmp = manifestPath + '.tmp';
      writeFileSync(tmp, JSON.stringify(manifest, null, 2) + '\n');
      renameSync(tmp, manifestPath);
    }
  }

  const rawBytes = results.reduce((s, r) => s + r.rawSize, 0);
  const wireBytes = results.reduce((s, r) => s + (r.transport ? r.gzSize : r.rawSize), 0);
  const gzBytes = results.reduce((s, r) => s + (r.transport ? r.gzSize : 0), 0);
  return {
    name, dir, mode, rawBytes, wireBytes, gzBytes,
    parts: results.map(({gz, ...rest}) => rest),
  };
}

export function processAssemblies(root, names = ASSEMBLIES, opts = {}) {
  const assemblies = names.map((name) => processAssembly(join(root, name), {...opts, name}));
  const total = {
    rawBytes: assemblies.reduce((s, a) => s + a.rawBytes, 0),
    wireBytes: assemblies.reduce((s, a) => s + a.wireBytes, 0),
    gzBytes: assemblies.reduce((s, a) => s + a.gzBytes, 0),
  };
  return {assemblies, total};
}

export const mib = (bytes) => bytes / 1048576;
const fmt = (bytes) => `${mib(bytes).toFixed(2)} MiB (${bytes} B)`;

function main(argv) {
  let mode = 'write', json = false, root = null;
  const names = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') mode = 'dry-run';
    else if (arg === '--check') mode = 'check';
    else if (arg === '--json') json = true;
    else if (arg === '--root') root = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node tools/make-gzip-transport.mjs [--dry-run|--check] [--json] [--root <dir>] [assembly ...]');
      return 0;
    } else if (arg.startsWith('--')) throw new Error(`unknown flag ${arg}`);
    else names.push(arg);
  }
  if (!root) root = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models');
  root = resolve(root);

  const {assemblies, total} = processAssemblies(root, names.length ? names : ASSEMBLIES, {mode});
  if (json) {
    console.log(JSON.stringify({mode, root, assemblies, total}, null, 2));
    return 0;
  }
  console.log(`gzip transport (${mode}) root=${root}`);
  for (const a of assemblies) {
    console.log(`${a.name}: raw ${fmt(a.rawBytes)} -> wire ${fmt(a.wireBytes)} ` +
      `(saved ${fmt(a.rawBytes - a.wireBytes)}, ${(100 * (1 - a.wireBytes / a.rawBytes)).toFixed(1)}%)`);
    for (const p of a.parts)
      console.log(`  ${p.path}: ${p.rawSize} -> ${p.transport ? p.gzSize + ' gz' : p.gzSize + ' gz (not smaller, no transport entry)'}`);
  }
  console.log(`TOTAL: raw ${fmt(total.rawBytes)} -> wire ${fmt(total.wireBytes)} ` +
    `(saved ${fmt(total.rawBytes - total.wireBytes)}, ${(100 * (1 - total.wireBytes / total.rawBytes)).toFixed(1)}%)`);
  if (mode === 'dry-run') console.log('dry-run: nothing written');
  if (mode === 'check') console.log('check: all transport entries verified');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (e) { console.error(`make-gzip-transport: ${e.message}`); process.exitCode = 1; }
}
