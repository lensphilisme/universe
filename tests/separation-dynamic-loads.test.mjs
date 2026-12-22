/* Separation audit (post deep-local-94, local only): dynamic-load
 * classification + manifest pinning in tools/build-entries.mjs.
 *
 * Shell <script src> classification (deep-local-88) never covered
 * runtime dynamic loads: lazy universe-audio.js /
 * universe-return-preview.js, every Worker (flight/fluid/scenery/
 * terrain), and the per-world app bundle renderer-bootstrap
 * appends. A dynamic load added to shared code would have shipped
 * to both worlds silently, and a worker could importScripts a
 * script its world excludes. Manifests were also trusted blindly:
 * a typo'd key was ignored (shipping the DOM it meant to exclude)
 * and page/pwaManifest were unvalidated write paths.
 *
 * The builder is executed for real here, against a temp copy of
 * the tree, once clean and once per injected leak. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const builder = read('tools/build-entries.mjs');
const shell = read('tools/shell.html');
const shellScripts = [...shell.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].split('?')[0]);
const dynamicBlock = builder.match(/const DYNAMIC_SCRIPTS = \{([\s\S]*?)\};/);
assert.ok(dynamicBlock, 'DYNAMIC_SCRIPTS registry present in builder');
const dynamicFiles = [...dynamicBlock[1].matchAll(/'([^']+)':/g)].map(m => m[1]);

function stageTree() {
  const dir = mkdtempSync(join(tmpdir(), 'universe-sep-'));
  const files = [
    'tools/build-entries.mjs', 'tools/shell.html', 'style.css', 'app.js',
    'simulation/manifest.json', 'observation/manifest.json',
    'simulation.webmanifest', 'observation.webmanifest',
    ...shellScripts, ...dynamicFiles,
  ];
  for (const f of new Set(files)) {
    mkdirSync(join(dir, dirname(f)), { recursive: true });
    cpSync(join(root, f), join(dir, f));
  }
  return dir;
}
function build(dir) {
  try {
    const out = execFileSync(process.execPath, [join(dir, 'tools/build-entries.mjs')], { encoding: 'utf8' });
    return { ok: true, out };
  } catch (e) {
    return { ok: false, out: String(e.stdout || '') + String(e.stderr || '') };
  }
}
const append = (dir, file, text) =>
  writeFileSync(join(dir, file), readFileSync(join(dir, file), 'utf8') + text);
const editManifest = (dir, mode, fn) => {
  const p = join(dir, mode, 'manifest.json');
  const m = JSON.parse(readFileSync(p, 'utf8')); fn(m);
  writeFileSync(p, JSON.stringify(m, null, 2));
};

test('dynamic registry covers every runtime-loaded script/worker, world-pinned', () => {
  const expected = {
    'universe-audio.js': ['simulation'],
    'universe-return-preview.js': ['simulation'],
    'universe-flight-worker.js': ['simulation'],
    'universe-fluid-worker.js': ['simulation'],
    'universe-scenery-lod-worker.mjs': ['simulation'],
    'universe-terrain-worker.js': ['simulation', 'observation'],
    'simulation-app.js': ['simulation'],
    'observation-app.js': ['observation'],
  };
  assert.deepEqual(dynamicFiles.sort(), Object.keys(expected).sort());
  for (const [file, worlds] of Object.entries(expected))
    assert.ok(dynamicBlock[1].includes(`'${file}': [${worlds.map(w => `'${w}'`).join(', ')}]`),
      `${file} pinned to ${worlds.join('/')}`);
  /* Observation corpus loads no Simulation dynamic target today. */
  const obs = read('observation-app.js');
  for (const f of ['universe-audio.js', 'universe-return-preview.js', 'universe-flight-worker.js'])
    assert.ok(!obs.includes(f), `observation bundle must not reference ${f}`);
});

test('builder succeeds on the clean tree (regen is the shipped worlds)', () => {
  const r = build(stageTree());
  assert.ok(r.ok, r.out);
  assert.match(r.out, /simulation\.html: -9 scripts/); /* deep-local-99: sim-observation deleted too, no longer excluded */
  assert.match(r.out, /observation.html: -43 scripts/); /*165 sever-debris excluded*/
});

test('unclassified dynamic load in shared code fails the build', () => {
  const dir = stageTree();
  append(dir, 'universe-state.js', "\nvoid UniverseBuild.versionedUrl('universe-transit.js', location.href);\n");
  const r = build(dir);
  assert.ok(!r.ok, 'build must refuse an unregistered dynamic load');
  assert.match(r.out, /unclassified dynamic load universe-transit\.js/);
});

test('Simulation-only dynamic load reaching Observation fails the build', () => {
  const dir = stageTree();
  append(dir, 'universe-state.js', "\nvoid UniverseBuild.versionedUrl('universe-audio.js', location.href);\n");
  const r = build(dir);
  assert.ok(!r.ok, 'build must refuse wrong-world dynamic load');
  assert.match(r.out, /observation: dynamic load universe-audio\.js is simulation-only/);
});

test('worker pulling an excluded script fails the build', () => {
  const dir = stageTree();
  append(dir, 'universe-flight-worker.js', "\nimportScripts('universe-observation.js');\n");
  const r = build(dir);
  assert.ok(!r.ok, 'build must refuse worker import of excluded script');
  assert.match(r.out, /simulation: dynamic script universe-flight-worker\.js pulls universe-observation\.js, which simulation excludes/);
});

test('manifest typo key / wrong page / stale DOM exclusion fail the build', () => {
  let dir = stageTree();
  editManifest(dir, 'simulation', m => { m.excludeDomId = m.excludeDomIds; });
  let r = build(dir);
  assert.ok(!r.ok && /unknown key excludeDomId/.test(r.out), r.out);

  dir = stageTree();
  editManifest(dir, 'simulation', m => { m.page = 'index.html'; });
  r = build(dir);
  assert.ok(!r.ok && /manifest page "index\.html" is not simulation\.html/.test(r.out), r.out);

  dir = stageTree();
  editManifest(dir, 'observation', m => { m.excludeDomIds.push('noSuchDomId'); });
  r = build(dir);
  assert.ok(!r.ok && /excludeDomIds noSuchDomId not in shell/.test(r.out), r.out);

  dir = stageTree();
  editManifest(dir, 'observation', m => { m.pwaManifest = 'simulation.webmanifest'; });
  r = build(dir);
  assert.ok(!r.ok && /pwaManifest "simulation\.webmanifest" is not observation\.webmanifest/.test(r.out), r.out);
});
