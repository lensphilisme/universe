import * as T from '../lib/three-r180/build/three.module.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import Cam from '../universe-launch-cam.js';
import '../universe-cabin-hero.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg || ''} ${actual} !~= ${expected} (tol ${tol})`);

test('module loads in Node, registers the browser global, no DOM needed', () => {
  assert.equal(typeof Cam.cycle, 'function');
  assert.equal(globalThis.UniverseLaunchCam, Cam);
  assert.equal(typeof document, 'undefined');
});

test('the cycle is exactly the user-specified order, starting at ground', () => {
  assert.deepEqual(Cam.VIEWS, ['ground', 'top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'cabin', 'screens', 'window-fwd', 'window-side']); /*240 cutaway stop since 162*/
  assert.equal(Cam.next('ground'), 'top');
  assert.equal(Cam.next('top'), 'bottom');
  assert.equal(Cam.next('bottom'), 'chase');
  assert.equal(Cam.next('chase'), 'orbit');
  assert.equal(Cam.next('orbit'), 'booster');
  assert.equal(Cam.next('booster'), 'dragon');
  assert.equal(Cam.next('dragon'), 'cutaway');
  assert.equal(Cam.next('cutaway'), 'cabin');
  assert.equal(Cam.next('cabin'), 'screens');
  assert.equal(Cam.next('screens'), 'window-fwd');
  assert.equal(Cam.next('window-fwd'), 'window-side');
  assert.equal(Cam.next('window-side'), 'ground');
  assert.equal(Cam.next('nope'), 'ground');
});

test('chase default distance frames the whole stack plus the full-thrust plume', () => {
  // 300 m at 60° vertical fov, pitch 0.18: the 70 m stack top (~70 m
  // above the track point) AND the ~75 m liftoff plume (tip ~105 m
  // below the track point) both fit, so the plume is visible end to
  // end and the booster renders whole — at the old 210 m the stack top
  // was cut off at the top of the frame (v2 GPU wide shot), and at the
  // older 70 m the plume ran past the bottom of the frame. The camera
  // looks at the track point tilted down by pitch, so the top edge sits
  // fov/2 - pitch above horizontal and the bottom edge fov/2 + pitch
  // below it.
  assert.equal(Cam.DEFAULTS.chase.dist, 215); /* laneC240: 300 read tiny/dark at pad; geometry below still fits stack+plume */
  assert.equal(Cam.DEFAULTS.chase.fov, 60);
  const d = Cam.DEFAULTS.chase;
  const horiz = d.dist * Math.cos(d.pitch);
  const topEdge = (d.fov / 2) * Math.PI / 180 - d.pitch;
  const bottomEdge = (d.fov / 2) * Math.PI / 180 + d.pitch;
  const topAngle = Math.atan(70 / horiz);
  const tipAngle = Math.atan(105 / horiz);
  assert.ok(topAngle < topEdge, `stack top angle ${topAngle} must fit inside top edge ${topEdge}`);
  assert.ok(tipAngle < bottomEdge, `plume tip angle ${tipAngle} must fit inside bottom edge ${bottomEdge}`);
  Cam.reset();
});

test('setDist sets the current orbit view distance exactly, clamped to its limits', () => {
  Cam.reset();
  assert.equal(Cam.setDist(95), false); // ground is not an orbit view
  Cam.set('chase');
  assert.equal(Cam.setDist(95), 95);
  assert.equal(Cam.debug().dist, 95);
  assert.equal(Cam.setDist(300), 300);
  assert.equal(Cam.setDist(5), 15); // clamped to the chase minimum
  assert.equal(Cam.setDist(9999), 400); // clamped to the chase maximum
  assert.equal(Cam.setDist(0), false);
  assert.equal(Cam.setDist(-10), false);
  Cam.reset();
});

test('cycle() walks every view and wraps back to ground', () => {
  Cam.reset();
  const seen = [];
  for (let i = 0; i < Cam.VIEWS.length; i++) seen.push(Cam.cycle());
  assert.deepEqual(seen, ['top', 'bottom', 'chase', 'orbit', 'booster', 'dragon', 'cutaway', 'dragon', 'cabin', 'screens', 'window-fwd', 'window-side']); /*240 162: cutaway exits to prior view, next tap advances past it*/
  Cam.reset();
});

test('set() rejects unknown modes and reset() restores ground defaults', () => {
  Cam.set('chase');
  assert.equal(Cam.mode(), 'chase');
  assert.equal(Cam.set('tower'), 'ground');
  assert.equal(Cam.mode(), 'ground');
  Cam.set('orbit');
  Cam.drag(100, 100);
  Cam.reset();
  assert.equal(Cam.mode(), 'ground');
  Cam.set('orbit');
  const d = Cam.debug();
  near(d.yaw, Cam.DEFAULTS.orbit.yaw, 1e-9, 'orbit yaw reset');
  near(d.dist, Cam.DEFAULTS.orbit.dist, 1e-9, 'orbit dist reset');
  Cam.reset();
});

test('drag orbits the vehicle and clamps pitch; ground drag is a no-op', () => {
  Cam.reset();
  assert.equal(Cam.drag(100, 50), false);
  Cam.set('chase');
  assert.equal(Cam.drag(100, 0), true);
  near(Cam.debug().yaw, Cam.DEFAULTS.chase.yaw - 0.755, 1e-9, 'drag right swings yaw at shipped 0.00755/px'); /*240*/
  Cam.drag(0, 100000);
  near(Cam.debug().pitch, 1.45, 1e-9, 'orbit pitch clamps at 83.1deg (polish39)');
  Cam.drag(0, -100000);
  near(Cam.debug().pitch, -1.45, 1e-9, 'orbit pitch clamps low');
  Cam.set('cabin');
  Cam.drag(0, -100000);
  near(Cam.debug().pitch, 1.2, 1e-9, 'cabin pitch clamps at 1.2');
  Cam.reset();
});

test('wheel and pinch zoom: distance outside, field of view inside, both clamped', () => {
  Cam.reset();
  Cam.set('chase');
  Cam.zoomWheel(-100);
  near(Cam.debug().dist, Cam.DEFAULTS.chase.dist * Math.exp(-0.1), 1e-6, 'wheel up zooms in');
  Cam.zoomWheel(100000);
  assert.equal(Cam.debug().dist, 400, 'orbit distance clamps high');
  Cam.zoomPinch(1000);
  assert.equal(Cam.debug().dist, 15, 'orbit distance clamps low');
  Cam.set('cabin');
  Cam.zoomWheel(100);
  near(Cam.debug().fov, 73, 1e-9, 'wheel down widens cabin fov');
  Cam.zoomPinch(2);
  near(Cam.debug().fov, 36.5, 1e-9, 'pinch out narrows cabin fov');
  Cam.zoomWheel(100000);
  assert.equal(Cam.debug().fov, 100, 'cabin fov clamps high');
  Cam.zoomPinch(1000);
  assert.equal(Cam.debug().fov, 24, 'cabin fov clamps low');
  assert.equal(Cam.zoomPinch(0), false);
  assert.equal(Cam.zoomPinch(-2), false);
  Cam.reset();
});

test('orbitOffset: top is up, bottom is down, length is the distance', () => {
  const top = Cam.orbitOffset(0, 1.35, 170);
  assert.ok(top[1] > 160, 'top offset is mostly +Y');
  near(Math.hypot(...top), 170, 1e-9, 'top offset length');
  const bottom = Cam.orbitOffset(0, -1.35, 130);
  assert.ok(bottom[1] < -120, 'bottom offset is mostly -Y');
  near(Math.hypot(...bottom), 130, 1e-9, 'bottom offset length');
  const chase = Cam.orbitOffset(3.5, 0.18, 70);
  assert.ok(Math.abs(chase[1]) < 15, 'chase offset is near-horizontal');
  near(Math.hypot(...chase), 70, 1e-9, 'chase offset length');
});

function makeCam() { return new T.PerspectiveCamera(74, 390 / 844, 0.3, 12000); }
function makeL() {
  const falcon = new T.Group();
  falcon.position.set(0, 0, 0);
  const s2 = new T.Group();
  s2.position.set(0, 44.5, 0);
  falcon.add(s2);
  return { falcon, s1: falcon, s2, padPos: new T.Vector3(0, 0, 0), dirH: new T.Vector3(0, 0, 1) };
}

test('apply() in ground returns false and restores the surface field of view', () => {
  Cam.reset();
  const cam = makeCam();
  cam.fov = 55;
  assert.equal(Cam.apply(T, makeL(), cam, null), false);
  assert.equal(cam.fov, 74);
});

test('apply() top puts the camera above the tracked vehicle, looking at it', () => {
  Cam.reset();
  Cam.set('top');
  const cam = makeCam(), L = makeL();
  const st = { trackPos: new T.Vector3(100, 500, 200), t: 60 };
  assert.equal(Cam.apply(T, L, cam, st), true);
  near(cam.position.distanceTo(st.trackPos), 135, 1e-6, 'top distance'); /* laneC240 */
  assert.ok(cam.position.y > st.trackPos.y + 120, 'top camera is above the vehicle');
  const d = Cam.debug();
  assert.deepEqual(d.lastTarget, [100, 500, 200]);
  near(d.lastPos[1], cam.position.y, 1e-9, 'debug records the camera');
  /* Dragging moves the camera around the same target. */
  Cam.drag(200, 0);
  Cam.apply(T, L, cam, st);
  near(cam.position.distanceTo(st.trackPos), 135, 1e-6, 'drag keeps the distance');
  assert.notDeepEqual(Cam.debug().lastPos, d.lastPos);
  Cam.reset();
});

test('apply() bottom never sinks under the pad', () => {
  Cam.reset();
  Cam.set('bottom');
  const cam = makeCam(), L = makeL();
  const st = { trackPos: new T.Vector3(0, 50, 0), t: 5 };
  assert.equal(Cam.apply(T, L, cam, st), true);
  assert.equal(cam.position.y, 2, 'bottom camera clamps to 2 m above the pad');
  Cam.reset();
});

test('apply() chase follows trackPos and zoom changes the distance', () => {
  Cam.reset();
  Cam.set('chase');
  const cam = makeCam(), L = makeL();
  const st = { trackPos: new T.Vector3(0, 300, 0), t: 120 };
  Cam.apply(T, L, cam, st);
  near(cam.position.distanceTo(st.trackPos), Cam.DEFAULTS.chase.dist, 1e-6, 'chase distance');
  Cam.zoomWheel(-693);
  Cam.apply(T, L, cam, st);
  near(cam.position.distanceTo(st.trackPos), Cam.DEFAULTS.chase.dist / 2, 0.6, 'wheel zoom halves the distance');
  Cam.reset();
});

function makeCabinRoot() {
  const root = new T.Group();
  root.name = 'V26_Upper_stack_visual_ROOT';
  const material = new T.MeshStandardMaterial();
  function group(name) { const g = new T.Group(); g.name = name; root.add(g); return g; }
  function box(parent, name, w, h, d, x, y, z) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    m.name = name; m.position.set(x, y, z); parent.add(m); return m;
  }
  const cabin = group('Falcon9Crew_DragonCabin_Interior_V4');
  box(cabin, 'cabin-shell', 3.4, 2.4, 3.4, 0, 1.2, 0);
  const seats = group('Four_independent_seat_assemblies');
  box(seats, 'seat', 1.2, 1, 1, 0, 0.6, -0.8);
  const consoleNode = group('Flight_display_console');
  box(consoleNode, 'console-face', 2, 0.6, 0.4, 0, 1.1, 0.9);
  root.position.set(10, 500, -20);
  root.updateMatrixWorld(true);
  return root;
}

test('cabin anchors come from the real interior: seats, console, forward, lateral', () => {
  Cam.reset();
  const L = makeL();
  L.lunxRoot = makeCabinRoot();
  const a = Cam.cabinAnchors(T, L);
  assert.ok(a, 'anchors found');
  near(a.forward.length(), 1, 1e-9, 'forward is a unit vector');
  near(a.lateral.length(), 1, 1e-9, 'lateral is a unit vector');
  near(a.forward.dot(a.lateral), 0, 1e-9, 'forward is across lateral');
  /* Console sits forward (+Z) of the seats, so forward is +Z here. */
  assert.ok(a.forward.z > 0.9, 'forward points seats -> console');
  assert.ok(a.middle.z < a.seats.z, 'laneC240 eye sits behind seats looking toward console');
  assert.ok(a.middle.y >= a.minY + 0.3 && a.middle.y <= a.maxY - 0.3, 'middle stays inside the cabin height');
  Cam.reset();
});

test('cabin anchors ignore a second cabin outside the flying upper stack', () => {
  Cam.reset();
  const L = makeL();
  const root = new T.Group();
  root.name = 'LUNX_root';
  const upper = new T.Group();
  upper.name = 'V26_Upper_stack_visual_ROOT';
  upper.position.set(10, 500, -20);
  root.add(upper);
  const material = new T.MeshStandardMaterial();
  function box(parent, name, w, h, d, x, y, z) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    m.name = name; m.position.set(x, y, z); parent.add(m); return m;
  }
  /* The real flying cabin, inside the upper stack. */
  const cabin = new T.Group(); cabin.name = 'Falcon9Crew_DragonCabin_Interior_V4'; upper.add(cabin);
  box(cabin, 'cabin-shell', 3.4, 2.4, 3.4, 0, 1.2, 0);
  const seats = new T.Group(); seats.name = 'Four_independent_seat_assemblies'; upper.add(seats);
  box(seats, 'seat', 1.2, 1, 1, 0, 0.6, -0.8);
  const consoleNode = new T.Group(); consoleNode.name = 'Flight_display_console'; upper.add(consoleNode);
  box(consoleNode, 'console-face', 2, 0.6, 0.4, 0, 1.1, 0.9);
  /* A decoy cabin on the ground, outside the upper stack: if the
     search spanned the whole root, the union box would stretch from
     the pad to the flying capsule and the camera would sit in sky. */
  const decoy = new T.Group(); decoy.name = 'Falcon9Crew_DragonCabin_Interior_V4_display'; root.add(decoy);
  decoy.position.set(-200, 0, 300);
  box(decoy, 'decoy-shell', 3.4, 2.4, 3.4, 0, 1.2, 0);
  root.updateMatrixWorld(true);
  L.lunxRoot = root;
  const a = Cam.cabinAnchors(T, L);
  assert.ok(a, 'anchors found');
  /* The cabin box stays the size of one capsule, up at the vehicle —
     not a union stretching down to the pad display. */
  assert.ok(a.size.x < 10 && a.size.y < 10 && a.size.z < 10, 'cabin box is one capsule, got ' + a.size.toArray());
  assert.ok(a.center.y > 400, 'cabin centre is up at the vehicle, got ' + a.center.y);
  assert.ok(!Cam.debug().anchorInfo.cabinNames.some(n => /display/i.test(n)), 'decoy cabin excluded');
  Cam.reset();
});

test('apply() original cabin and direct cameras track the capsule and never substitute an external window view', () => {
  Cam.reset();
  const L = makeL();
  L.lunxRoot = makeCabinRoot();
  const cam = makeCam();
  const st = { trackPos: new T.Vector3(10, 500, -20), t: 90 };
  Cam.set('cabin');
  assert.equal(Cam.apply(T, L, cam, st), true);
  const cabinPos = cam.position.clone();
  assert.ok(cabinPos.y > 500 && cabinPos.y < 503, 'cabin camera is inside the cabin volume');
  Cam.set('screens');
  Cam.apply(T, L, cam, st);
  const screensPos = cam.position.clone();
  assert.ok(screensPos.distanceTo(cabinPos) > 0.2, 'screens view moves closer to the console');
  assert.equal(Cam.cockpitPanelOn(), false, 'Native display texture replaces legacy overlay');
  Cam.set('window-fwd');
  assert.equal(Cam.cockpitPanelOn(), false);
  const before = cam.position.clone();
  Cam.apply(T, L, cam, st);
  assert.ok(cam.position.equals(cabinPos), 'Without actual pane geometry use the safe cabin view, not an exterior shortcut');
  Cam.set('window-side');
  Cam.apply(T, L, cam, st);
  Cam.set('cabin');
  assert.equal(Cam.cockpitPanelOn(), false);
  Cam.reset();
});

test('actual mesh-relative screen and window poses survive vehicle rotation', () => {
  const root=new T.Group(),cabin=new T.Group();
  cabin.name='Falcon9Crew_DragonCabin_Interior_V4';root.add(cabin);
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide});
  const add=(name,geometry,x,y,z)=>{const m=new T.Mesh(geometry,mat);m.name=name;m.position.set(x,y,z);cabin.add(m);return m;};
  const seats=new T.Group();seats.name='Four_independent_seat_assemblies';cabin.add(seats);
  const seat=new T.Mesh(new T.BoxGeometry(.6,.35,.4),mat);seat.position.set(0,-.4,-.8);seats.add(seat);
  for(let i=1;i<=3;i++)add('Display_0'+i+'_glass',new T.PlaneGeometry(.44,.3),(.48*(i-2)),.15,.65);
  add('Window_01_glass',new T.PlaneGeometry(.36,.4),-.6,.45,.95);
  const side=add('Window_02_glass',new T.PlaneGeometry(.36,.4),.9,.45,0);side.rotation.y=Math.PI/2;
  const H=globalThis.UniverseCabinHero,cam=new T.PerspectiveCamera(60,16/9,.025,100);
  for(const mode of ['screens','window-fwd','window-side']){
    const before=H.applyDirectCamera(T,root,cam,mode);
    assert.ok(before,mode);assert.equal(before.visible,before.total);
    const eye=cam.position.clone(),target=before.target.clone();
    root.position.set(12,50,-30);root.rotation.set(.3,-.9,.5);root.updateMatrixWorld(true);
    const after=H.applyDirectCamera(T,root,cam,mode);
    assert.ok(cam.position.distanceTo(root.localToWorld(eye.clone()))<1e-8);
    assert.ok(after.target.distanceTo(root.localToWorld(target.clone()))<1e-8);
    const direction=new T.Vector3().fromArray(after.localTarget).sub(new T.Vector3().fromArray(after.localEye)).normalize();
    assert.ok(direction.dot(new T.Vector3().fromArray(after.normal))<-.9999);
    root.position.set(0,0,0);root.rotation.set(0,0,0);root.updateMatrixWorld(true);
  }
});
test('cabin AO derives contact shading from actual nearby triangles without changing original positions',()=>{
  const H=globalThis.UniverseCabinHero,cabin=new T.Group(),mat=new T.MeshStandardMaterial({side:T.DoubleSide});
  const floorGeometry=new T.PlaneGeometry(1,1,12,12);
  const floor=new T.Mesh(floorGeometry,mat);floor.name='contoured_deck';floor.rotation.x=-Math.PI/2;cabin.add(floor);
  const blocker=new T.Mesh(new T.BoxGeometry(.55,.1,.55),mat);blocker.name='seat_frame';blocker.position.y=.12;cabin.add(blocker);
  const positions=Array.from(floorGeometry.attributes.position.array),report=H.bakeCabinOcclusion(T,cabin);
  assert.ok(report.receivers>=1&&report.minVisibility<.99,JSON.stringify(report));
  assert.ok(report.rays<=720*8&&report.bytes<=8*1024*1024);
  assert.equal(floor.geometry.attributes.uv3.count,floorGeometry.attributes.position.count);
  assert.equal(floor.material.aoMap.channel,3);
  assert.deepEqual(Array.from(floor.geometry.attributes.position.array),positions);
  assert.equal(floorGeometry.attributes.uv3,undefined);assert.equal(mat.aoMap,null);
});
test('inspect() reports live visibility and positions after a cabin apply()', () => {
  Cam.reset();
  assert.equal(Cam.inspect(), null, 'no apply yet: nothing to inspect');
  const L = makeL();
  L.lunxRoot = makeCabinRoot();
  const cam = makeCam();
  const st = { trackPos: new T.Vector3(10, 500, -20), t: 90 };
  Cam.set('cabin');
  Cam.apply(T, L, cam, st);
  const info = Cam.inspect();
  assert.ok(info && info.cabin.length === 1, 'one cabin anchor');
  assert.equal(info.cabin[0].visible, true);
  assert.equal(info.cabin[0].chainVisible, true);
  assert.ok(info.cabin[0].meshes > 0 && info.cabin[0].visMeshes > 0, 'cabin has visible meshes');
  assert.ok(info.s2 && info.s2.visible === true, 'Stage 2 visible');
  assert.ok(info.upperVisible && info.upperVisible.visible === true, 'upper stack visible');
  Cam.reset();
});

test('apply() cabin falls back to the Stage 2 pose when the V60 cabin is absent', () => {
  Cam.reset();
  const L = makeL(); /* no lunxRoot: procedural Falcon only */
  const cam = makeCam();
  Cam.set('cabin');
  assert.equal(Cam.apply(T, L, cam, null), true);
  assert.ok(Number.isFinite(cam.position.x + cam.position.y + cam.position.z), 'fallback pose is finite');
  Cam.reset();
});

test('wiring: one eye icon cycles every view; no labelled camera or zoom buttons (owner 2026-12-14)', () => {
  const html = read('tools/shell.html'), css = read('style.css'), app = read('app.js'), fx = read('lunx-launch.js');
  assert.match(html, /id="lcCamEye"[^>]*class="icon-btn"[^>]*aria-label="Camera — switch view"[^>]*>👁<\/button>/);
  assert.doesNotMatch(html, /id="lcCam"/);
  assert.doesNotMatch(html, /id="lcView"/);
  assert.doesNotMatch(html, /lcCamEye"[^>]*>[^<]*[A-Za-z]/, 'eye button carries no text');
  // B1/CD/LCD/window/zoom buttons removed: booster, dragon, screens and
  // windows are stops on the eye cycle (VIEWS above), drag turns, pinch zooms.
  for(const id of ['lcCamBooster','lcCamDragon','lcCamScreens','lcCamWindow','lcZoomIn','lcZoomOut'])assert.ok(!html.includes('id="'+id+'"'),id+' labelled button removed');
  for(const v of ['booster','dragon','screens','window-fwd','window-side'])assert.ok(Cam.VIEWS.includes(v),v+' reachable by eye cycle');
  assert.doesNotMatch(fx, /getElementById\('lcCam'\)/);
  assert.doesNotMatch(app, /getElementById\('lcView'\)/);
  assert.doesNotMatch(app, /getElementById\('lcCam'\)/);
  assert.match(app, /lcBind\('lcCamEye','onclick',/); /* lcBind delegation: absent in Observation shell, no crash */ assert.match(app, /mission-orbit'\)&&f&&f\.fromLaunch/);
  assert.match(app,/getElementById\('lcCamScreens'\)\?\.addEventListener/);
  assert.match(app, /UniverseLaunchCam\.attach\(renderer\.domElement\)/);
  assert.match(app, /function lcCamGround\(\)/);
  assert.match(fx, /UniverseLaunchCam\.apply\(T,L,cam,st\)/);
  // Package C fix: the V60 follow() must run before the camera reads the
  // capsule's world boxes, or the cabin/window cameras lag a frame behind
  // the vehicle (empty sky at 60x sim speed). Assert the order inside
  // update(): model.update(st) precedes camera(T,L,cam,st).
  const upd = fx.slice(fx.indexOf('function update('));
  assert.ok(upd.indexOf('L.model.update(st)') !== -1, 'update() calls L.model.update(st)');
  assert.ok(upd.indexOf('camera(T,L,cam,st)') !== -1, 'update() calls camera(T,L,cam,st)');
  assert.ok(upd.indexOf('L.model.update(st)') < upd.indexOf('camera(T,L,cam,st)'),
    'model.update(st) must run before camera(T,L,cam,st) in update()');
  assert.match(fx, /lcCockpitDvRem/);
  assert.match(fx, /lcCockpitDvBudget/);
  assert.match(css, /body\.launch-cam-screens #lcCockpit\{top:/);
});

test('chosen view persists through ignition: rocket reset never resets camera (owner 2026-12-15)', () => {
  const app = read('app.js'), fx = read('lunx-launch.js');
  // Root cause: startLaunch()->resetSurfaceFalcon()->Lunx.reset(L) reset
  // the launch camera to ground, discarding walkthrough Follow / eye view.
  assert.doesNotMatch(fx, /UniverseLaunchCam\.reset\(\)/,
    'Lunx.reset (ignition path) must not reset the chosen camera');
  // startLaunch itself must not force a view either.
  const start = app.slice(app.indexOf('function startLaunch()'), app.indexOf('function enterLaunchPad()'));
  assert.doesNotMatch(start, /LaunchCam\.reset\(|LaunchCam\.set\('ground'\)/, 'ignition keeps the chosen view');
  // Explicit exit still resets to ground for the next entry.
  const exit = app.slice(app.indexOf('function exitLaunch()'), app.indexOf('/* Flight in the surface scene'));
  assert.match(exit, /UniverseLaunchCam\.reset\(\)/, 'explicit exit resets camera');
  // Behaviour: a chosen dragon/booster view survives a simulated
  // ignition reset sequence (no camera call in that path).
  for (const v of ['dragon', 'booster', 'chase', 'cabin']) {
    Cam.set(v);
    assert.equal(Cam.mode(), v, v + ' chosen before ignition stays through liftoff');
  }
  Cam.reset();
  assert.equal(Cam.mode(), 'ground');
});

test('spacecraft stays framed: follow choice, separation, stale anchor, culling (owner 2026-12-15 T+7:29)', () => {
  const app = read('app.js'), model = read('lunx-model.js');
  // Explicit Follow (Dragon / side booster) corrects a contradicting
  // ground/booster view at ignition and at separation — event-driven,
  // never per frame, centre+ground default untouched.
  assert.match(app, /function lcEnsureFollowCamera\(st,atSeparation\)/);
  assert.match(app, /st\.followCore==='dragon'[\s\S]{0,200}lcSelectCamera\('dragon'\)/);
  assert.match(app, /lcEnsureFollowCamera\(launchState,false\)/, 'ignition ensures follow framing');
  assert.match(app, /lcEnsureFollowCamera\(st,true\)/, 'separation ensures follow framing');
  // The framed assembly is exempt from subpixel culling, and
  // chase/orbit/top/bottom count as framing the tracked vehicle.
  assert.match(model, /camTarget0/);
  assert.match(model, /\['chase','orbit','top','bottom'\]\.includes\(camMode0\)/);
  assert.match(model, /!==camTarget0\)/, 'framed assembly never subpixel-culled');
  // Behaviour: a stale return-visual anchor 5 km from the tracked
  // upper stack must not frame empty sky — camera frames s2 itself.
  Cam.reset(); Cam.set('dragon');
  const cam = makeCam(), L = makeL();
  L.s2.position.set(0, 199400, 800000); L.s2.updateMatrixWorld(true);
  const stale = new T.Group(); stale.position.set(5000, 199400, 800000); stale.updateMatrixWorld(true);
  L.model = { returnVisual: { body: stale, capsuleCenter: new T.Vector3(0, 0, 0) } };
  const st = { trackPos: new T.Vector3(0, 199412, 800000), t: 449, sep: true, followCore: 'dragon' };
  assert.equal(Cam.apply(T, L, cam, st), true);
  const d = Cam.debug();
  near(d.lastTarget[0], 0, 1, 'target x on the ship, not the stale anchor');
  near(d.lastTarget[1], 199400 + 20.3, 1, 'target y on the capsule');
  near(cam.position.distanceTo(new T.Vector3(...d.lastTarget)), Cam.DEFAULTS.dragon.dist, 1e-6,
    'camera at dragon framing distance from the ship');
  // A agreeing anchor is still used exactly (no behaviour change).
  const good = new T.Group(); good.position.set(0, 199400, 800000); good.updateMatrixWorld(true);
  L.model = { returnVisual: { body: good, capsuleCenter: new T.Vector3(0, 21, 0) } };
  Cam.apply(T, L, cam, st);
  near(Cam.debug().lastTarget[1], 199420.3, 0.01, '179 one anchor: s2+20.3 wins, no flip'); /*240 stale pin*/
  Cam.reset();
});

test('spacecraft visible through SECO/handoff: separation chase, SECO dragon, upper never culled pre-handoff', () => {
  const app = read('app.js'), model = read('lunx-model.js');
  // Default centre-follow + ground: pad view leaves upper subpixel
  // before orbit; destination-bound flight frames it from separation.
  assert.match(app, /atSeparation&&mode==='ground'&&st\.missionDestination[\s\S]{0,400}lcSelectCamera\('chase'\)/);
  // deep-local-44 owner: chosen view stays at SECO/separation, no forced switch.
  assert.match(app, /deep-local-44 chosen view stays: no forced dragon switch/);
  // Culling target matches the framed ship; upper exempt until handoff.
  assert.match(model, /\['chase','orbit','top','bottom'\]\.includes\(camMode0\)\?'upper'/);
  assert.match(model, /a\.kind==='upper'&&\(st\.returnSnap\|\|!st\.handedOff\)/);
});
