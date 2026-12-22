import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
/* Owner phone takeover-2: null is not an object evaluating
 * 'surfScene.background.lerpColors'. Staged surface entry runs sky
 * compute before surface-chrome sets background; scene default null. */
test('worldScene background initialised at creation (157 one scene)', () => {
  /* deep-local-52: Simulation factory creates scene with background;
     Observation path sets Color(0) immediately after creation. */
  const i = app.indexOf('var worldScene=_simF?');
  assert.ok(i >= 0);
  assert.match(app.slice(i, i + 500), /_simF\.createScene\(THREE,\{background:0x000000,fog:null\}\)/);
  assert.match(app, /if\(!worldScene\.background\|\|!worldScene\.background\.isColor\)worldScene\.background=new THREE\.Color\(0x01020a\);/); /* 157 one background object */
});
test('lerpColors site guards null background (executed verbatim)', () => {
  const i = app.indexOf('.lerpColors(sky.dayBgC');
  assert.ok(i >= 0);
  const guardStart = app.lastIndexOf('(worldScene.background??=', i);
  assert.ok(guardStart >= 0 && i - guardStart < 200, 'guard immediately before lerp');
  const snippet = app.slice(guardStart, app.indexOf('\n', i));
  class Color { constructor(c){this.c=c;this.isColor=true;} lerpColors(a,b,n){this.c=n;} }
  const sandbox = { THREE:{Color}, worldScene:{background:null},
    sky:{dayBgC:new Color(1),nightBgC:new Color(2)}, cfg:{sky:0x87b5d6}, nf:0.5 };
  vm.createContext(sandbox);
  vm.runInContext(snippet, sandbox); // threw on null before fix
  assert.equal(sandbox.worldScene.background.c, 0.5);
});
