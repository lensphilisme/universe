/* Separate entry files (owner 2026-12-17: rebuild the files
 * separately — rules and physics are only for Simulation).
 *
 * index.html is now only the picker: its two choices are links to
 * simulation.html and observation.html. Each page is generated here
 * from the shared shell markup with its own script stack:
 *  - simulation.html never loads Observation travel code
 *    (universe-observation.js); startObserverTransit already
 *    returns false without it, so no Observation path can run.
 *  - observation.html never loads the launch/flight stack
 *    (lunx-launch, heavy, flame, smoke, dragon-return, walkthrough,
 *    vehicles, cues, flight-bridge, launch-cam).
 * Each page locks its entry via __entryPendingChoice before app.js
 * evaluates, so there is no in-page mode switch and no handoff
 * between modes: leaving a mode means returning to index.html.
 * Shared code (ephemeris, realism data, terrain, textures) stays
 * shared — it is data, not rules. Regenerate after editing
 * index.html or either manifest: node tools/build-entries.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shell = readFileSync(join(root, 'index.html'), 'utf8');

for (const mode of ['simulation', 'observation']) {
  const manifest = JSON.parse(readFileSync(join(root, mode, 'manifest.json'), 'utf8'));
  let page = shell;
  let removed = 0;
  for (const file of manifest.excludeScripts) {
    const tag = new RegExp(`<script[^>]*src="${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^"]*"[^>]*></script>\\n?`);
    if (!tag.test(page)) throw new Error(`${mode}: ${file} not found in index.html shell`);
    page = page.replace(tag, '');
    removed++;
  }
  /* Watchdog denominator counts declared shell resources. */
  page = page.replace(/var TOTAL=(\d+),/, (m, n) => `var TOTAL=${Number(n) - removed},`);
  /* Lock the entry before any app code runs; picker never shows. */
  page = page.replace(
    '<div id="entryPicker"',
    `<script>window.__UNIVERSE_ENTRY_LOCK='${mode}';window.__entryPendingChoice='${mode}';</script>\n<div id="entryPicker" hidden`
  );
  page = page.replace(/<title>[^<]*<\/title>/, `<title>Universe — ${mode === 'simulation' ? 'Simulation' : 'Observation'}</title>`);
  writeFileSync(join(root, manifest.page), page);
  console.log(`${manifest.page}: excluded ${removed} scripts (${manifest.excludeScripts.join(', ')})`);
}
