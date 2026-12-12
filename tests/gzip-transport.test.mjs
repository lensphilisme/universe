import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {processAssembly, processAssemblies, sha256hex, gzipPart} from '../tools/make-gzip-transport.mjs';

// The runtime's own acceptance check, loaded the same way as
// tests/lossless-transport.test.mjs.
const ctx = vm.createContext({window: {}, Blob, Response, DecompressionStream, console});
vm.runInContext(readFileSync(new URL('../lunx-assets.js', import.meta.url), 'utf8'), ctx);
const LunxAssets = ctx.window.LunxAssets;

// Build a fake assembly dir: compressible parts + extra manifest fields that
// must survive untouched. Returns {root, dir, raws}.
function fixture(t, partBuffers) {
  const root = mkdtempSync(join(tmpdir(), 'gzip-transport-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const dir = join(root, 'fake-v60');
  mkdirSync(dir);
  const parts = partBuffers.map((raw, i) => {
    const path = `part-${String(i).padStart(3, '0')}.bin`;
    writeFileSync(join(dir, path), raw);
    return {path, size: raw.length, sha256: sha256hex(raw)};
  });
  const manifest = {
    version: 1,
    bytes: partBuffers.reduce((s, b) => s + b.length, 0),
    sha256: sha256hex(Buffer.concat(partBuffers)),
    parts,
    assembly: 'fake',
    ownership: {originalNodes: [0, 1]},
  };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return {root, dir, manifest};
}

const compressible = (n, seed) => Buffer.from(Array.from({length: n}, (_, i) => (i * 7 + seed) % 13));

test('generate: gzip round-trip, transport entry accepted by lunx-assets, fields preserved', (t) => {
  const raws = [compressible(200000, 1), compressible(50000, 2)];
  const {dir, manifest} = fixture(t, raws);
  const result = processAssembly(dir, {mode: 'write', name: 'fake-v60'});
  assert.equal(result.rawBytes, manifest.bytes);
  assert.ok(result.wireBytes < result.rawBytes);
  assert.equal(result.gzBytes, result.wireBytes);

  const after = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  assert.deepEqual(Object.keys(after), Object.keys(manifest), 'top-level field order preserved');
  assert.equal(after.assembly, 'fake');
  assert.deepEqual(after.ownership, {originalNodes: [0, 1]});
  after.parts.forEach((p, i) => {
    assert.deepEqual(Object.keys(p), ['path', 'size', 'sha256', 'transport']);
    assert.equal(p.transport.encoding, 'gzip');
    assert.equal(p.transport.path, p.path + '.gz');
    const gz = readFileSync(join(dir, p.transport.path));
    assert.equal(gz.length, p.transport.size);
    assert.ok(p.transport.size < p.size);
    // Exact round-trip back to the original part bytes + hash.
    assert.deepEqual(gunzipSync(gz), raws[i]);
    assert.equal(sha256hex(gunzipSync(gz)), p.sha256);
    // The runtime accepts this entry shape (and would fetch it).
    assert.deepEqual({...LunxAssets.transportEntry(p)}, p.transport);
  });
});

test('generate is idempotent and deterministic (mtime 0)', (t) => {
  const {dir} = fixture(t, [compressible(100000, 3)]);
  processAssembly(dir, {mode: 'write'});
  const manifest1 = readFileSync(join(dir, 'manifest.json'));
  const gz1 = readFileSync(join(dir, 'part-000.bin.gz'));
  processAssembly(dir, {mode: 'write'});
  assert.deepEqual(readFileSync(join(dir, 'manifest.json')), manifest1);
  assert.deepEqual(readFileSync(join(dir, 'part-000.bin.gz')), gz1);
  // gzip header mtime bytes (offset 4..8) are zero: no timestamp churn.
  assert.deepEqual([...gz1.subarray(4, 8)], [0, 0, 0, 0]);
  assert.deepEqual(gzipPart(compressible(1000, 0)), gzipPart(compressible(1000, 0)));
});

test('dry-run measures and writes nothing', (t) => {
  const {dir} = fixture(t, [compressible(100000, 4)]);
  const before = readFileSync(join(dir, 'manifest.json'));
  const result = processAssembly(dir, {mode: 'dry-run'});
  assert.ok(result.wireBytes < result.rawBytes, 'still reports the saving');
  assert.equal(existsSync(join(dir, 'part-000.bin.gz')), false);
  assert.deepEqual(readFileSync(join(dir, 'manifest.json')), before);
});

test('hash mismatch refuses before writing anything', (t) => {
  const {dir, manifest} = fixture(t, [compressible(50000, 5), compressible(50000, 6)]);
  // Corrupt the second part on disk (same length, wrong bytes).
  const corrupted = Buffer.from(compressible(50000, 6));
  corrupted[0] ^= 0xff;
  writeFileSync(join(dir, 'part-001.bin'), corrupted);
  const before = readFileSync(join(dir, 'manifest.json'));
  assert.throws(() => processAssembly(dir, {mode: 'write'}), /sha256 .* != manifest .*; refusing/);
  // Even the valid first part must not have been written (verify-all-first).
  assert.equal(existsSync(join(dir, 'part-000.bin.gz')), false);
  assert.equal(existsSync(join(dir, 'part-001.bin.gz')), false);
  assert.deepEqual(readFileSync(join(dir, 'manifest.json')), before);
  assert.equal(manifest.parts[0].transport, undefined);
});

test('check: fails when missing, passes after generate, fails when tampered', (t) => {
  const {dir} = fixture(t, [compressible(80000, 7)]);
  assert.throws(() => processAssembly(dir, {mode: 'check'}), /missing transport entry/);
  processAssembly(dir, {mode: 'write'});
  const ok = processAssembly(dir, {mode: 'check'});
  assert.ok(ok.wireBytes < ok.rawBytes);
  // Tamper with the .gz payload (same length): inflated hash must catch it.
  const gzPath = join(dir, 'part-000.bin.gz');
  const gz = Buffer.from(readFileSync(gzPath));
  gz[gz.length - 20] ^= 0xff;
  writeFileSync(gzPath, gz);
  assert.throws(() => processAssembly(dir, {mode: 'check'}), /gunzip failed|inflated (size|sha256)/);
});

test('incompressible part gets no transport entry (runtime rejects size >= raw)', (t) => {
  const raw = randomBytes(4096);
  const {dir} = fixture(t, [raw]);
  const result = processAssembly(dir, {mode: 'write'});
  assert.equal(result.parts[0].transport, false);
  assert.equal(result.wireBytes, result.rawBytes);
  assert.equal(existsSync(join(dir, 'part-000.bin.gz')), false);
  const after = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  assert.equal(after.parts[0].transport, undefined);
  // And --check accepts the deliberate absence.
  processAssembly(dir, {mode: 'check'});
});

test('processAssemblies totals across assemblies', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'gzip-transport-multi-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  for (const name of ['a-v60', 'b-v60']) {
    const dir = join(root, name);
    mkdirSync(dir);
    const raw = compressible(60000, name.length);
    writeFileSync(join(dir, 'part-000.bin'), raw);
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({
      version: 1, bytes: raw.length, sha256: sha256hex(raw),
      parts: [{path: 'part-000.bin', size: raw.length, sha256: sha256hex(raw)}],
    }, null, 2) + '\n');
  }
  const {assemblies, total} = processAssemblies(root, ['a-v60', 'b-v60'], {mode: 'dry-run'});
  assert.equal(assemblies.length, 2);
  assert.equal(total.rawBytes, 120000);
  assert.equal(total.wireBytes, assemblies[0].wireBytes + assemblies[1].wireBytes);
  assert.ok(total.wireBytes < total.rawBytes);
});
