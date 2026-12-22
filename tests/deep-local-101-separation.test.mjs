/* deep-local-101 separation tranche A (local only): builder
 * fail-loud gaps proven by injection against the deep-local-101
 * builder, each of which shipped wrong-world code/DOM/CSS silently:
 *
 * - Non-canonical shell markup: <script src='universe-observation.js'>,
 *   <SCRIPT SRC=…> and <header class='top'> matched none of the
 *   classification/removal/leak regexes (all lowercase double-quote).
 * - Balanced DOM removal truncated at a comment containing the
 *   closing tag (<!-- </div> --> inside #travelOv left #travelShade
 *   in simulation.html) or a quoted '>' in an attribute.
 * - Dynamic loads in other spellings: new Worker("…flight-worker…")
 *   in shared code, import(`…audio…`), import('…audio…'+search),
 *   and a static import inside a module worker.
 * - CSS grouping at-rules kept whole (@layer{#travelOv{…}} shipped
 *   to Simulation), @import unexamined, [id="travelOv"] attribute
 *   selectors stripped unread.
 * - PWA manifest contents trusted (id/start_url swapped to the
 *   other world), TOTAL trusted (999 shipped), a second literal
 *   entry-lock assignment overriding the baked lock, and the
 *   style.css/app.js rename unasserted.
 *
 * The builder is executed for real against a temp copy of the tree,
 * once clean and once per injected leak. The clean build must stay
 * byte-identical to the shipped worlds (asserted in the tranche
 * report; here the invariants are pinned). */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');
const shell = read('tools/shell.html');
const shellScripts = [...shell.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].split('?')[0]);
const dynamicFiles = [
  'universe-audio.js', 'universe-return-preview.js', 'universe-flight-worker.js',
  'universe-fluid-worker.js', 'universe-scenery-lod-worker.mjs',
  'universe-terrain-worker.js', 'simulation-app.js', 'observation-app.js',
];

const stagedDirs = [];
/* deep-local-101 coordinator: staged trees are ~7 MB each and
 * leaked per test — repeated suite runs filled the 512 MB
 * tmpfs and failed with ENOSPC. Always remove them. */
after(() => { for (const d of stagedDirs) rmSync(d, { recursive: true, force: true }); });
function stageTree() {
  const dir = mkdtempSync(join(tmpdir(), 'universe-sep101-'));
  stagedDirs.push(dir);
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
const replace = (dir, file, from, to) => {
  const p = join(dir, file), s = readFileSync(p, 'utf8');
  assert.ok(s.includes(from), `${file} contains ${JSON.stringify(from)}`);
  writeFileSync(p, s.replace(from, to));
};
const staged = (dir, file) => readFileSync(join(dir, file), 'utf8');

test('101 clean tree builds; each world carries only its own chrome/lock/TOTAL', () => {
  const dir = stageTree();
  const r = build(dir);
  assert.ok(r.ok, r.out);
  const sim = staged(dir, 'simulation.html'), obs = staged(dir, 'observation.html');
  assert.ok(!sim.includes('<header class="top">') && !sim.includes('id="travelOv"'));
  assert.ok(obs.includes('<header class="top">') && !obs.includes('data-mode="launch"'));
  for (const [mode, page, total] of [['simulation', sim, 69] /*165 sever-debris script*/, ['observation', obs, 35]]) {
    assert.equal(Number(/var TOTAL=(\d+),/.exec(page)[1]), total, `${mode} TOTAL`);
    const locks = [...page.matchAll(/__UNIVERSE_ENTRY_LOCK\s*=\s*'(simulation|observation)'/g)].map(m => m[1]);
    assert.deepEqual(locks, [mode], `${mode} exactly one literal lock`);
    assert.ok(page.includes(`href="${mode}.css`) && page.includes(`href="${mode}-app.js`));
    const pwa = JSON.parse(read(`${mode}.webmanifest`));
    assert.equal(pwa.id, `./${mode}.html`);
    assert.equal(pwa.start_url, `./${mode}.html`);
  }
});

test('101 non-canonical shell markup fails loud instead of shipping unclassified', () => {
  const cases = [
    ["<script defer src='universe-observation.js'></script>", /non-canonical src attribute/],
    ['<SCRIPT defer SRC="universe-observation.js"></SCRIPT>', /non-canonical uppercase tag/],
    [null, /non-canonical class attribute/], /* header class single-quoted below */
    ['<div id="scene"></div>', /duplicate DOM id/],
  ];
  for (const [inject, pattern] of cases) {
    const dir = stageTree();
    if (inject) replace(dir, 'tools/shell.html', '</body>', inject + '</body>');
    else replace(dir, 'tools/shell.html', '<header class="top">', "<header class='top'>");
    const r = build(dir);
    assert.ok(!r.ok, `build must refuse ${inject || 'single-quoted header class'}`);
    assert.match(r.out, pattern);
  }
});

test('101 balanced removal survives comments and quoted > inside excluded DOM', () => {
  const dir = stageTree();
  replace(dir, 'tools/shell.html', '<div id="travelOv" hidden>',
    '<div id="travelOv" hidden title="a>b"><!-- </div> -->');
  replace(dir, 'tools/shell.html', '<header class="top">',
    '<header class="top"><!-- </header> -->');
  const r = build(dir);
  assert.ok(r.ok, r.out);
  const sim = staged(dir, 'simulation.html'), obs = staged(dir, 'observation.html');
  assert.ok(!sim.includes('id="travelShade"'), 'travel overlay fully removed from Simulation');
  assert.ok(!sim.includes('class="top"') && !sim.includes('data-mode="launch"'),
    'observatory header fully removed from Simulation');
  assert.ok(obs.includes('id="travelShade"') && obs.includes('<header class="top">'),
    'Observation keeps its own chrome');
});

test('101 dynamic loads in any spelling are classified per world', () => {
  const cases = [
    ['universe-state.js', '\nvoid new Worker("universe-flight-worker.js");\n',
      /observation: dynamic load universe-flight-worker\.js is simulation-only/],
    ['universe-state.js', '\nvoid import(`universe-audio.js`);\n',
      /observation: dynamic load universe-audio\.js is simulation-only/],
    ['universe-state.js', "\nvoid import('universe-audio.js' + location.search);\n",
      /observation: dynamic load universe-audio\.js is simulation-only/],
    ['universe-scenery-lod-worker.mjs', "\nimport x from './universe-observation.js';\n",
      /simulation: dynamic script universe-scenery-lod-worker\.mjs pulls universe-observation\.js, which simulation excludes/],
    ['universe-state.js', "\nvoid UniverseBuild.versionedUrl('universe-' + name, location.href);\n",
      /concatenated dynamic load universe-/],
  ];
  for (const [file, inject, pattern] of cases) {
    const dir = stageTree();
    append(dir, file, inject);
    const r = build(dir);
    assert.ok(!r.ok, `build must refuse ${inject.trim()}`);
    assert.match(r.out, pattern);
  }
});

test('101 CSS grouping at-rules and attribute selectors are filtered per world', () => {
  const dir = stageTree();
  append(dir, 'style.css', [
    '@layer{#travelOv{color:#a10101}}',
    '@container (min-width:1px){.top{color:#a10202}}',
    '[id="travelOv"]{color:#a10303}',
    '[class~="top"]{color:#a10404}',
    '@scope(.top){p{color:#a10505}}',
    '',
  ].join('\n'));
  const r = build(dir);
  assert.ok(r.ok, r.out);
  const simCss = staged(dir, 'simulation.css'), obsCss = staged(dir, 'observation.css');
  for (const colour of ['#a10101', '#a10202', '#a10303', '#a10404', '#a10505']) {
    assert.ok(!simCss.includes(colour), `${colour} is Observation chrome, absent from simulation.css`);
    assert.ok(obsCss.includes(colour), `${colour} kept in observation.css`);
  }
});

test('101 CSS @import fails loud (unclassified stylesheet load)', () => {
  const dir = stageTree();
  append(dir, 'style.css', '\n@import "observation.css";\n');
  const r = build(dir);
  assert.ok(!r.ok, 'build must refuse @import');
  assert.match(r.out, /@import is an unclassified stylesheet load/);
});

test('101 PWA identity, TOTAL, entry lock and stylesheet rename are pinned', () => {
  let dir = stageTree();
  replace(dir, 'simulation.webmanifest', '"start_url": "./simulation.html"',
    '"start_url": "./observation.html"');
  let r = build(dir);
  assert.ok(!r.ok && /pwaManifest id\/start_url/.test(r.out), r.out);

  dir = stageTree();
  replace(dir, 'tools/shell.html', 'var TOTAL=78', 'var TOTAL=999');
  r = build(dir);
  assert.ok(!r.ok && /TOTAL=999 but watchdog-countable resources are 78/.test(r.out), r.out);

  dir = stageTree();
  replace(dir, 'tools/shell.html', '</body>',
    "<script>window.__UNIVERSE_ENTRY_LOCK='observation';</script></body>");
  r = build(dir);
  assert.ok(!r.ok && /__UNIVERSE_ENTRY_LOCK literal assignments/.test(r.out), r.out);

  dir = stageTree();
  replace(dir, 'tools/shell.html', 'href="style.css', 'href="shared.css');
  r = build(dir);
  assert.ok(!r.ok && /expected exactly preload\+stylesheet/.test(r.out), r.out);
});
