import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
/* moon222: feasible night window (Dec 26 23:27 Cape, plane
 * 1.1 deg, kit 1,683 kg, reserve 18 t/core, upper-stage TLI
 * retained) phased 54 d at dvUsed 25 in the browser,
 * direct-armed final, aborted on re-verify after 76 m/s
 * (apo 119,353 km), phased another 27 d, final again d81,
 * capture only ~d94. Headless fixture (parking radius toward
 * Moon) claimed capture d42.2 / avail 437 — it never flew
 * the browser phasing geometry.
 * Browser-geometry ellipse (apo r 121,130 km, peri alt
 * 600 km, plane 1.1 deg, fuel 4,147 kg, dvUsed 20, apoapsis
 * 120 deg from Moon direction, chosen-window epoch):
 * pre-fix adjust candidates 23.4 Mm/avail 323 (d14.8),
 * 26.5 Mm/459 (d18.6), 21.7 Mm/453 (d44.6) were all
 * rejected by the 15 Mm adjust gate, while direct final
 * armed at 25.1 Mm on d50.2 — the gate inconsistency is
 * the stall. Fix: light-kit branch accepts the priced
 * 15-30 Mm adjust band when predicted capture avail
 * >= 375 m/s (300 floor + 75 drift buffer); heavy
 * Dragon-alone keeps the 15 Mm gate. */
test('moon222: browser phasing ellipse captures >=300 and splashes', () => {
  const out = execFileSync(process.execPath,
    ['moon222-guidance/diag.mjs', 'epochShiftS=85860',
     'planeDeg=1.1', 'periAltKm=600', 'apoAngleDeg=120',
     'maxDays=100'],
    { cwd: new URL('..', import.meta.url).pathname,
      encoding: 'utf8', timeout: 300000 });
  const final = out.split('\n')
    .find(l => l.includes('phasing -> final'));
  assert.ok(final, 'final departure entered');
  const finalDay = Number(final.match(/PHASE d([\d.]+)/)[1]);
  assert.ok(finalDay < 30,
    `final d${finalDay} (pre-fix d50.2, browser d54)`);
  const end = JSON.parse(out.trim().split('\n').pop());
  assert.ok(end.capture, 'capture');
  const avail = 300 * 9.80665 *
    Math.log((10487 + end.capture.fuel) / 10487);
  assert.ok(avail >= 300, `capture avail ${Math.round(avail)} m/s`);
  assert.ok(end.capture.d < 45, `capture d${end.capture.d}`);
  assert.ok(end.tei && end.tei.dv > 0, 'TEI flown');
  assert.ok(end.splash, 'return splash');
  assert.equal(end.splash.failure, null);
});
