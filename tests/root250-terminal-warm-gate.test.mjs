// root250: terminal-count shader families warm behind the gate.
// root249 flight: fixed 4s/12s gate cap revealed pad with terminal
// queue uncompiled; housekeeping refuses to pump in terminal count,
// so ignition first-used them in-frame (programs 76->130 at T-8s).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('root250 gate waits for completion while compiles progress', () => {
  const seg = app.slice(app.indexOf('function finishLaunchFirstFrame'),
    app.indexOf('function launchDepthRoots'));
  assert.match(seg, /performance\.now\(\)-_wgProgress250<_wgStall250/,
    'stall watchdog, not fixed cap, ends an incomplete gate');
  assert.match(seg, /if\(_wr227\.compiled!==_wgLast250\)\{_wgLast250=_wr227\.compiled;_wgProgress250=performance\.now\(\);\}/,
    'compiled progress resets the watchdog');
  assert.match(seg, /_wg227\.pump\(\{behindGate:true\}\)/,
    'explicit behind-gate drain bypasses visible-frame backoff');
  assert.doesNotMatch(seg, /12000:4000/, 'old fixed cap gone');
  const readyAt = seg.indexOf("setLaunchAssetGate('ready')");
  assert.ok(seg.indexOf('warmup-gate227') < readyAt, 'gate result recorded before ready');
});

test('root250 vent family is terminal gate work, not deferred', () => {
  assert.match(app, /ventRig\?\.mesh\)effects\.push\(tag219\(_fr\.userData\.ventRig\.mesh,'vent'\)\)/);
  assert.doesNotMatch(app, /ventRig\?\.mesh\)deferred188\.push/);
});
