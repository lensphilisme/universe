// laneC240 eye views / cabin / cutaway / UI regressions (proof240-mobile).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('cabin lighting reads lit: screens undimmed, authored lights kept',()=>{
  const hero=read('universe-cabin-hero.js');
  assert.match(hero,/screenLinearGain:1/);
  assert.match(hero,/light\.intensity=Math\.min\(before\*\.92,ceiling\)/);
  assert.match(hero,/diffuseScale:\.88/);
});

test('direct camera pose discovery ignores LOD visibility',()=>{
  const hero=read('universe-cabin-hero.js');
  const direct=hero.slice(hero.indexOf('function directCamera'));
  assert.ok(!/if\(!n\.visible\)return/.test(direct),
    'LOD-hidden cabin meshes must not erase screens/window pose');
  assert.match(direct,/seat->console|seatToConsole|fwdPane/);
  assert.match(direct,/sidePane/);
});

test('chosen cabin view reveals essential band fast, bounded',()=>{
  const lod=read('universe-scene-lod.js');
  assert.match(lod,/cabinFloor = restoring227 \? 4/);
  assert.match(lod,/cabinTriBudget = 150000/);
  assert.match(lod,/liner\|window\|glass\|placard/);
});

test('cutaway shell outlines keep vehicle in place, label clears icons',()=>{
  const cut=read('universe-cutaway.js');
  for(const id of ['centre-shell-outline','stage2-shell-outline','capsule-shell-outline'])
    assert.ok(cut.includes(id),id);
  const css=read('style.css');
  assert.match(css,/\.cutaway-label\{[^}]*bottom:calc\(74px/);
});

test('eye defaults frame subject readable at pad',()=>{
  const cam=read('universe-launch-cam.js');
  assert.match(cam,/'chase': \{ yaw: 0\.9, pitch: 0\.14, dist: 215/);
  assert.match(cam,/'cutaway': \{ yaw: 0\.7, pitch: 0\.12, dist: 100/);
  assert.match(cam,/'top': \{ yaw: 0, pitch: 1\.35, dist: 135/);
});

test('window choice panel compact: verdict + details, buttons reachable',()=>{
  const app=read('app.js');
  assert.match(app,/lcWindowDetails/);
  assert.match(app,/height:150px/);
  assert.ok(!/bottom:168px;z-index:9998/.test(app));
});
