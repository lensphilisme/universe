// root306-map: Review designer map was crushed into a 56px canvas
// (root305 step13 pixels: verdict/Δv lines over Earth/Moon/parking
// labels). Canvas is now 100px in style + render height, space
// reclaimed from designer-panel padding only. Label-box geometry
// at 100px must clear for every destination; 56px is pinned as
// the overlapping before-state so the height cannot regress.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../universe-trajectory-map.js');
const src = readFileSync(new URL('../universe-walkthrough.js',
  import.meta.url), 'utf8');

test('root306 designer canvas height 100 in style and render', () => {
  assert.match(src, /id="wtDesignerMap"[^]*?height:100px/);
  assert.match(src, /var w = canvas\.clientWidth \|\| 340, h = 100;/);
  assert.doesNotMatch(src, /wtDesignerMap[^]*?height:56px/);
});

function fakeCtx() {
  const labels = [];
  return { labels, font: '11px system-ui', textAlign: 'center',
    fillStyle: '', strokeStyle: '', lineWidth: 1,
    clearRect(){}, fillRect(){}, beginPath(){}, arc(){}, ellipse(){},
    moveTo(){}, lineTo(){}, closePath(){}, fill(){}, stroke(){},
    setLineDash(){}, roundRect(){}, rect(){},
    createRadialGradient: () => ({ addColorStop(){} }),
    measureText: t => ({ width: String(t).length * 6 }),
    fillText(t, x, y) { const w = String(t).length * 6;
      const size = parseFloat((this.font.match(/([\d.]+)px/)||[])[1]||11);
      const x0 = this.textAlign === 'right' ? x - w
        : this.textAlign === 'left' ? x : x - w/2;
      labels.push({ text: String(t), x0, x1: x0+w,
        y0: y-size, y1: y+2 }); } };
}
function overlaps(labels) {
  const out = [];
  for (let i = 0; i < labels.length; i++)
    for (let j = i+1; j < labels.length; j++) {
      const a = labels[i], b = labels[j];
      if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1)
        out.push(a.text + ' <> ' + b.text);
    }
  return out;
}
const CASES = [
  ['moon', 1000, 2943, 887, 3132], ['earth', 1000, 0, 100, 0],
  ['mars', 1000, 2943, 5350, 3600], ['manual', 1000, 0, null, null]];

test('root306 designer labels clear at 100px, overlapped at 56px', () => {
  for (const [dest, dv, stage, need, dep] of CASES) {
    const g = M.missionGeometry({ destination: dest,
      dvAvailableMps: dv, dvStageMps: stage, dvNeededMps: need,
      dvDepartureMps: dep, parkingAltKm: 200, liftOk: true });
    const tall = fakeCtx(); M.drawMission(tall, 307, 100, g);
    assert.deepEqual(overlaps(tall.labels), [],
      dest + ' labels overlap at 100px');
    // top-three discipline: verdict + Δv + body/parking labels only
    assert.ok(tall.labels.length <= 5, dest + ' label count');
    if (dest === 'moon' || dest === 'mars') {
      const short = fakeCtx(); M.drawMission(short, 307, 56, g);
      assert.ok(overlaps(short.labels).length > 0,
        dest + ' before-state should overlap at 56px');
    }
  }
});

test('root306 any-mission verdicts name the destination', () => {
  const verdict = dest => M.missionGeometry({ destination: dest,
    dvAvailableMps: 1000, dvStageMps: 2943, dvNeededMps: 887,
    dvDepartureMps: 3132, parkingAltKm: 200, liftOk: true }).verdict;
  assert.match(verdict('moon'), /INTERCEPT/);
  assert.match(verdict('earth'), /EARTH ORBIT/);
  assert.match(verdict('manual'), /MANUAL/);
});
