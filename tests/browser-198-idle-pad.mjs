/* 198 idle-pad repro: owner correction — simulation refreshes itself
   after 4-5 s, NO clicks. Load simulation.html at phone viewport,
   touch nothing, sample 1x/500ms: navigations, errors, context loss,
   tier stats/desired, warmup, census, heap, camera dist/mode.
   Screenshots at ~5s and end. Env: IDLE_SECONDS, IDLE_QUERY. */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
const pw = await import(process.env.PLAYWRIGHT_PATH ||
  (process.env.HOME + '/.npm/_npx/705bc6b22212b352/node_modules/playwright/index.mjs'));
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = process.env.IDLE_OUT || (ROOT + 'idle-proof');
mkdirSync(OUT, { recursive: true });
const PORT = 19827, SECONDS = Number(process.env.IDLE_SECONDS || 30);
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const report = { navigations: [], errors: [], console: [], samples: [], requests: [] };
let browser;
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/simulation.html`)).ok) break; } catch {} await sleep(200); }
  browser = await pw.chromium.launch({ executablePath: process.env.CHROME_BIN || '/opt/hatch/bin/hatch-chromium-sandbox', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('framenavigated', f => { if (f === page.mainFrame()) report.navigations.push({ t: Date.now() - t0, url: f.url() }); });
  page.on('pageerror', e => report.errors.push({ t: Date.now() - t0, msg: String(e.message || e).slice(0, 300) }));
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) report.console.push({ t: Date.now() - t0, type: m.type(), text: m.text().slice(0, 240) }); });
  page.on('crash', () => report.errors.push({ t: Date.now() - t0, msg: 'PAGE CRASH' }));
  const t0 = Date.now();

  const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.ktx2':'application/octet-stream','.glb':'model/gltf-binary','.bin':'application/octet-stream','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'};
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'universe.local') { report.requests.push({t:Date.now()-t0,ext:url.href.slice(0,120)}); return route.abort(); }
    let path = decodeURIComponent(url.pathname); if (path === '/') path = '/simulation.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(normalize(ROOT)) || !existsSync(file) || !statSync(file).isFile()) {
      report.requests.push({t:Date.now()-t0,path,missing:true}); return route.fulfill({status:404,body:'nf'});
    }
    const body = readFileSync(file);
    report.requests.push({t:Date.now()-t0,path,bytes:body.length});
    return route.fulfill({status:200,contentType:MIME[extname(file).toLowerCase()]||'application/octet-stream',body});
  });
  await page.goto(`http://universe.local/simulation.html${process.env.IDLE_QUERY || ''}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.evaluate(() => {
    window.__idleProbe = { mark: Math.random(), ctxLost: 0, ctxRestored: 0, longtasks: [] };
    document.addEventListener('webglcontextlost', () => window.__idleProbe.ctxLost++, true);
    document.addEventListener('webglcontextrestored', () => window.__idleProbe.ctxRestored++, true);
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__idleProbe.longtasks.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  }).catch(e => report.errors.push({ msg: 'probe install: ' + e.message }));
  let shot5 = false;
  let tierSeenAt=0; for (let i = 0; i < 600; i++) {
    await sleep(500);
    const t = Date.now() - t0;
    const s = await page.evaluate(() => {
      const tier = window.LunxAssets?.vehicleTextureTierReport196?.();
      const cam = window.UniverseLaunchCam?.debug?.();
      const c = window.__census191;
      return {
        probe: window.__idleProbe ? { ctxLost: window.__idleProbe.ctxLost, ctxRestored: window.__idleProbe.ctxRestored, longtasks: window.__idleProbe.longtasks.length, maxLongtask: Math.max(0, ...window.__idleProbe.longtasks) } : null,
        body: document.body.className.slice(0, 120),
        sheetOpen: (() => { const e = document.getElementById('wtSheet'); return !!e && !e.hidden; })(),
        vehicle: document.getElementById('lcVehicle')?.value || null,
        cam: cam ? { mode: cam.mode, dist: cam.dist != null ? Math.round(cam.dist * 10) / 10 : null } : null,
        tier: tier ? { desired: tier.desired, level: tier.level, textures: tier.textures, residentMiB: tier.residentMiB, upgrades: tier.upgrades, downgrades: tier.downgrades, upgradeFailures: tier.upgradeFailures, sliced: tier.sliced, dims: tier.dims } : null,
        warmup: window.__warmup188 || null,
        census: c ? { widerMiB: c.residencyWiderTotalMiBEstimate, texMiB: c.textureMiBEstimate, partial: c.censusPartial, ageMs: c.censusAgeMs } : null,
        heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
        err: document.getElementById('err')?.textContent?.slice(0, 160) || '',
        loadIssue: document.getElementById('loadIssue')?.textContent?.slice(0, 160) || '',
      };
    }).catch(e => ({ evalErr: String(e).slice(0, 200) }));
    report.samples.push({ t, ...s });
    console.log(t, JSON.stringify(s));
    if (!shot5 && t >= 5000) { shot5 = true; await page.screenshot({ path: OUT + '/idle-5s.png' }).catch(() => {}); }
    if (s.evalErr) break;
    if (!tierSeenAt && s.tier?.textures > 0) { tierSeenAt = t; console.log('TIER REGISTERED at', t, JSON.stringify(s.tier)); await page.screenshot({path:OUT+'/idle-tier-registered.png'}).catch(()=>{}); }
    if (tierSeenAt && t - tierSeenAt > SECONDS * 1000) break;
    if (!tierSeenAt && t > Number(process.env.IDLE_MAX_MS||280000)) break;
  }
  await page.screenshot({ path: OUT + '/idle-end.png' }).catch(() => {});
  report.alive = await page.evaluate(() => !!window.__idleProbe?.mark).catch(() => false);
} finally {
  writeFileSync(OUT + '/idle-report.json', JSON.stringify(report, null, 2));
  if (browser) await browser.close().catch(() => {});
  server.kill();
}
console.log('navigations', JSON.stringify(report.navigations));
console.log('errors', JSON.stringify(report.errors.slice(0, 8)));
console.log('console', JSON.stringify(report.console.slice(0, 12)));
assert.equal(report.navigations.length, 1, 'no idle refresh/reload');
assert.ok(report.alive, 'JS context survived idle');
const last = report.samples[report.samples.length - 1];
assert.equal(last?.probe?.ctxLost ?? 0, 0, 'no context loss idle');
console.log('IDLE PAD OK');
