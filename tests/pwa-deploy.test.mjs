import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../universe-gfx.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(root, p), 'utf8');

/* Minimal JPEG SOF dimension reader (no image deps in the test env). */
function jpegSize(buf) {
  assert.equal(buf[0], 0xff); assert.equal(buf[1], 0xd8);
  let i = 2;
  while (i < buf.length - 9) {
    assert.equal(buf[i], 0xff, 'JPEG marker expected');
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error('no JPEG SOF marker');
}

test('PWA manifest: valid, relative, theme matches the site, honest icon', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.short_name, 'Universe');
  assert.match(m.name, /^Universe/);
  for (const k of ['id', 'start_url', 'scope']) {
    assert.ok(m[k].startsWith('./'), `${k} must stay relative for any deploy path`);
  }
  assert.equal(m.display, 'fullscreen');
  assert.ok(m.display_override.includes('standalone'));
  const bg = read('style.css').match(/--bg:(#[0-9a-f]{6})/i)[1].toLowerCase();
  assert.equal(m.theme_color.toLowerCase(), bg);
  assert.equal(m.background_color.toLowerCase(), bg);
  assert.ok(Array.isArray(m.icons) && m.icons.length >= 1);
  for (const icon of m.icons) {
    assert.ok(existsSync(path.join(root, icon.src)), `icon exists: ${icon.src}`);
    const { width, height } = jpegSize(readFileSync(path.join(root, icon.src)));
    assert.equal(icon.sizes, `${width}x${height}`, 'sizes must state true dimensions');
    assert.equal(width, height, 'icon is square');
    assert.ok(width >= 512, 'icon meets the >=512 install criterion');
    assert.equal(icon.type, 'image/jpeg');
  }
});

test('PWA: deliberately no service worker anywhere in the shell', () => {
  const shell = readdirSync(root).filter((f) => /\.(js|html)$/.test(f));
  for (const f of shell) {
    assert.doesNotMatch(read(f), /serviceWorker\s*\.\s*register/,
      `${f} must not register a service worker (stale-shell risk vs auto-deploy)`);
  }
});

test('.vercelignore: only provably-unreferenced dirs excluded', () => {
  const lines = read('.vercelignore').split('\n')
    .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  assert.deepEqual(lines.sort(), ['.github', 'docs', 'tests', 'tools']);
  // No production/QA code fetches from the excluded directories.
  const code = readdirSync(root).filter((f) => /\.(js|html)$/.test(f))
    .map((f) => read(f)).join('\n');
  for (const dir of lines) {
    assert.doesNotMatch(code, new RegExp(`(fetch\\(|src=|href=|import\\()['"\`]${dir.replace('.', '\\.')}/`),
      `nothing loads from ${dir}/ at runtime`);
  }
});

test('.vercelignore: reachable model tiers are NOT excluded', () => {
  const ignore = read('.vercelignore');
  const assets = read('lunx-assets.js');
  const app = read('app.js');
  // Evidence each tier is reachable, so excluding it would break a mode.
  assert.match(assets, /launchAssetVariant[\s\S]*?DRAGON_SOURCE\.master/,
    'falcon-v60 is the production/launchqa default variant');
  assert.match(app, /loadPhysicalReturn\(THREE,LunxAssets\.DRAGON_SOURCE\.isolated/,
    'lunx-dragon-v60 is the production Dragon return');
  assert.match(app, /loadDragonX\(THREE,LunxAssets\.DRAGON_SOURCE\.isolated/,
    'lunx-dragon-v60 is the production Dragon X');
  for (const v of ['mobile', 'compressed', 'runtime']) {
    assert.match(assets, new RegExp(`launchqa.*v60.*${v}|v60'\\)==='${v}'`),
      `falcon-v60-${v} is a launchqa diagnostic variant`);
  }
  const excluded = ignore.split('\n').map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  for (const tier of ['falcon-v60', 'falcon-v60-mobile', 'falcon-v60-compressed',
    'falcon-v60-runtime', 'lunx-dragon-v60']) {
    assert.ok(!excluded.some((l) => l.includes(tier)),
      `${tier} must not be deploy-excluded while reachable`);
  }
});

test('dead quality system neutralised: marked unapplied, never stored', () => {
  assert.equal(globalThis.UniverseGfx.QUALITY_APPLIED, false);
  assert.match(read('universe-gfx.js'), /QUALITY TABLE IS NOT APPLIED/);
  const integration = read('universe-integration.js');
  assert.doesNotMatch(integration, /autoSelectQuality\s*\(/,
    'integration must not call the dead auto-select');
  assert.doesNotMatch(integration, /state\.quality\s*=[^=]/,
    'integration must not store a gfx tier as state.quality');
  assert.match(integration, /qualityApplied: false/);
  // The one live UniverseGfx use stays wired.
  assert.match(integration, /UniverseGfx\.attachContextLossRecovery/);
});

test('WebGPU bootstrap: flags match WebGL, fallback intact', () => {
  const boot = read('renderer-bootstrap.js');
  assert.match(boot, /new T\.WebGPURenderer\(\{antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'\}\)/);
  assert.match(boot, /renderer'\)!=='webgpu'\|\|!navigator\.gpu\)\{clearTimeout\(gpuDeadline\);start\(\);return;\}/, /* polish36: bounded WebGPU attempt, same WebGL default */
    'opt-in gate unchanged');
  assert.match(boot, /catch\(e\)\{[^}]*webgl-fallback/,
    'init failure still falls back to WebGL');
  assert.match(boot, /isWebGPUBackend/);
});

test('index.html links the manifest and theme colour', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest"\/>/);
  const bg = read('style.css').match(/--bg:(#[0-9a-f]{6})/i)[1].toLowerCase();
  assert.match(html, new RegExp(`<meta name="theme-color" content="${bg}"/>`, 'i'));
});

test('telemetry honesty: MeasureFPS duration up to 300s, per-phase samples', () => {
  const app = read('app.js');
  // Optional duration parameter, default 15s unchanged; cap 300 makes
  // the claimed 5-minute benchmark real (UniverseMeasureFPS(300)).
  assert.match(app, /window\.UniverseMeasureFPS=function\(seconds=15\)/);
  assert.match(app, /Math\.max\(5,Math\.min\(300,Number\(seconds\)\|\|15\)\)\*1000/);
  assert.match(app, /phaseSamples:Object\.fromEntries/);
  // renderPerformance sums all surface passes, labelled by scope;
  // renderer.info alone would be last-pass only.
  // Polish5: same all-passes sum, loop instead of reduce closures.
  assert.match(app, /calls\+=passes\[i\]\.calls;triangles\+=passes\[i\]\.triangles;/);
  assert.match(app, /lastSurfaceRenderStats=\{passes,calls,triangles,/);
  assert.match(app, /drawCalls:lastSurfaceRenderStats\?\.calls\?\?renderer\.info/);
  assert.match(app, /scope:lastSurfaceRenderStats\?'all-surface-passes':'last-pass'/);
});
