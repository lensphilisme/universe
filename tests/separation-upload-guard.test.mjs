import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('app.js');

/* Separation window upload guard (2026-12-12 tab kill). The per-frame
   upload budget cannot split one texture: the 8192x4096 Earth atlas
   (~128 MiB before mipmaps) would upload whole in a single frame
   under the at-least-one rule. Such oversized uploads must not start
   during sep-coast/ses-coast, the seconds around separation and MVac
   ignition. Same real texture, seconds later. */

test('live mission phase is published for upload scheduling', () => {
  assert.match(app, /window\.UniverseLaunchPhase=\(S\.flight\.launchActive&&launchState&&launchState\.snap\)\?launchState\.snap\.phase:null/, /* deep-local-65 */
    'phase is the live snapshot phase, null outside a flight');
});

test('oversized uploads defer out of the separation window', () => {
  assert.match(app, /var sepWindow=window\.UniverseLaunchPhase==='sep-coast'\|\|window\.UniverseLaunchPhase==='ses-coast'/,
    'window is sep-coast through ses-coast');
  assert.match(app, /if\(\(restoring\|\|\(\(criticalWindow\|\|window\.__anticipateLevel==='critical'\)&&!job\.essential\)\)&&bytes>budget\)\{/,
    'non-essential oversize waits out the window and context-restore; essential surface atlas/cloud admits sole-oversize (root243-earth: constrained+launchActive is critical all flight, so the old rule never assigned the decoded 4K atlas in orbit)');
  assert.match(app, /if\(spent>0&&spent\+bytes>budget\)break;/,
    'the ordinary per-frame budget still applies');
});
