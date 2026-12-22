// FIX3 item 12 (UNIFIED 2026-12-09) — ONE REAL OBJECT, TWO VIEWS.
// The surface sky no longer paints sprites: it borrows the real globe
// meshes (same objects, materials, textures) into the surface scene and
// returns them on exit. No disc canvases, no separate sky textures.
import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('no surface-sky sprites are created for planets, moons or the Sun', () => {
  // The disc-painting module is deleted.
  assert.doesNotMatch(app, /function skyDiscTexture\(/);
  assert.doesNotMatch(app, /function skyBodyApplyReal\(/);
  assert.doesNotMatch(app, /function skyDrawRings\(/);
  assert.doesNotMatch(app, /function skyPoleScreenRot\(/);
  assert.doesNotMatch(app, /function skyGlobeMapImage\(/);
  assert.doesNotMatch(app, /function skySrcData\(/);
  assert.doesNotMatch(app, /function skySample\(/);
  assert.doesNotMatch(app, /function skyRingLoad\(/);
  // No sprite is built for a sky body or the Sun in buildSurfaceGroup.
  assert.doesNotMatch(app, /new THREE\.Sprite\(new THREE\.SpriteMaterial\(\{map:discTex\(b\.tex\)/);
  assert.doesNotMatch(app, /new THREE\.Sprite\(new THREE\.SpriteMaterial\(\{map:discTex\(_skyP\.diffuseSun/);
  // The forward-scatter halo is an atmospheric effect, not a Sun copy, and stays.
  assert.match(app, /discTex\('sunHalo'\)/);
});

test('borrow registry exists and restores parent, transform and fog', () => {
  assert.match(app, /var skyBorrowed=\[\];/);
  assert.match(app, /function skyBorrowedHas\(obj\)/);
  assert.match(app, /function skyBorrowObj\(obj\)/);
  assert.match(app, /function skyReturnObj\(obj\)/);
  assert.match(app, /function skyReturnAll\(\)/);
  assert.match(app, /function skyRealObj\(target\)/);
  assert.match(app, /function skyMeshGeoR\(obj,target\)/);
  // Re-parenting records the original parent/position/scale/rotation.
  assert.match(app, /parent:obj\.parent,kind:obj\.userData\?\.worldKind,pos:obj\.position\.clone\(\),scale:obj\.scale\.clone\(\),rot:obj\.rotation\.clone\(\)/); /* 157 home kind saved/restored */
  // Fog is switched off while borrowed (surface fog would swallow sky objects) and restored.
  assert.match(app, /m\.fog=false/);
  assert.match(app, /rec\.mats\[j\]\.m\.fog=rec\.mats\[j\]\.fog/);
  // The mesh is re-parented into the surface scene.
  assert.match(app, /worldAdd\(obj,'surface'\);/);
});

test('activateSurface borrows the Sun and every sky body; exitSurface returns them', () => {
  assert.match(app, /skyReturnAll\(\);\s*\n if\(!surfCache\[cfg\.id\]\)/);
  assert.match(app, /var _sunObj=skyRealObj\('sun'\);\s*\n {2}if\(_sunObj\)\{skyBorrowObj\(_sunObj\);_sky\.sun=_sunObj;\}/);
  assert.match(app, /var o=b\.target\?skyRealObj\(b\.target\):null;/);
  assert.match(app, /b\.extF=\(b\.target==='saturn'\)\?2\.404:1;/);
  // Return before the exit transit starts (the planet must be there to fly away from).
  assert.match(app, /skyReturnAll\(\);\s*\n \/\* Clean exit \(owner\): no atmosphere-entry\/climb animation/); assert.doesNotMatch(app,/UniverseTransit\.start/);
  // Every surface->main-scene transition returns the borrowed meshes
  // (enterOrbit, travel arrival, leave-the-sim) — the render loop's
  // launch/main-scene lines are NOT touched (labels tests assert them).
  assert.match(app, /function enterOrbit\(id,orbitKm,phaseDeg\)\{[\s\S]*?if\(typeof skyReturnAll==='function'\)skyReturnAll\(\);\s*\n S\.view\.surfaceActive=false;/); /* deep-local-65 */
  assert.match(app, /closeDestinationPicker\(\);\s*\n \/\* FIX3 item 12 \(unified\) — leaving the sim for the observatory[\s\S]*?if\(typeof skyReturnAll==='function'\)skyReturnAll\(\);/);
  assert.strictEqual((app.match(/if\(typeof skyReturnAll==='function'\)skyReturnAll\(\);/g) || []).length, 3);
  assert.doesNotMatch(app, /skyReturnAll\(\);renderer\.render\(scene,camera\)/);
});

test('updatePositions never resets a borrowed mesh position or scale', () => {
  assert.match(app, /var borrowed=skyBorrowedHas\(rec\.mesh\)/); /* polish24: hoisted once per body */
  assert.match(app, /if\(!borrowed\)rec\.mesh\.scale\.setScalar/);
  assert.match(app, /if\(!skyBorrowedHas\(sun\)\)sun\.scale\.setScalar/);
  // Moons (reconciled 2026-12-09 under option A): a single guard block
  // covers every position/scale write — the sim branch (true LOCAL_K
  // distance/radius) and the observatory branch (compact UScale radius),
  // both fed by moonOffsetKm's real direction (SPICE/GeoVector/mean orbit).
  assert.match(app, /borrowedM=skyBorrowedHas\(mr\.mesh\)/); /* polish24 hoist */
  assert.match(app, /if\(!borrowedM\)\{\n\s*if\(sim\)\{/);
  assert.match(app, /mr\.mesh\.scale\.setScalar\(\(\(UniverseRealism\.BODIES\[mr\.id\]\?\.radiusKm\|\|mr\.mn\.d\/2\)\*LOCAL_K\)\/mr\.r\);/);
  assert.match(app, /mr\.mesh\.position\.set\(offset\[0\],offset\[1\],offset\[2\]\)\.multiplyScalar\(LOCAL_K\);/);
  assert.match(app, /var radius=Math\.max\(mr\.minD,UScale\.overviewRadius\(km,mr\.minD\)\+\(mr\.dVis-mr\.nominalRadius\)\);/);
  assert.match(app, /mr\.mesh\.position\.set\(offset\[0\],offset\[1\],offset\[2\]\)\.normalize\(\)\.multiplyScalar\(radius\);/);
  // The old per-branch one-liners are gone — no unguarded moon write survives.
  assert.doesNotMatch(app, /mr\.mesh\.position\.copy\(spvec/);
  assert.doesNotMatch(app, /mr\.mesh\.position\.copy\(goff/);
  assert.doesNotMatch(app, /mr\.mesh\.position\.copy\(ep/);
  assert.doesNotMatch(app, /mr\.mesh\.position\.set\(Math\.cos\(ang\)\*mr\.dVis/);
  // The spin still updates (the face shown stays the face the globe shows).
  // Polish13: rotation.y is the IAU prime-meridian angle W, the same
  // phase the canonical/surface-sky basis uses — not catalogue phase.
  assert.match(app, /rec\.mesh\.rotation\.y=primeMeridianDeg\(id,d,ttSec\)\*D2R/);
});

test('surfSkyCompute places borrowed meshes at true angular size', () => {
  // Fixed large distance (not 1/sin(ang/2): that puts a huge body at eye
  // height, below the horizon it hangs above); scale makes the relevant
  // half-extent subtend ang at that distance.
  assert.match(app, /var SKY_MESH_D=5000;/);
  assert.match(app, /b\.mesh\.position\.copy\(dirYP\(-ab\.az,ab\.alt\)\.multiplyScalar\(SKY_MESH_D\)\)\.add\(worldCamera.position\);/);
  assert.match(app, /b\.mesh\.scale\.setScalar\(SKY_MESH_D\*Math\.sin\(ang\/2\)\/\(b\.geoR\*b\.extF\)\);/);
  // Saturn is still sized by the 140,000 km ring span (fix2 sizing).
  assert.match(app, /if\(b\.target==='saturn'\)rad=140000;/);
  // The Sun mesh is placed the same way, with the minimum-bright-point clamp.
  assert.match(app, /sky\.sun\.position\.copy\(sd\.clone\(\)\.multiplyScalar\(SKY_MESH_D\)\)\.add\(worldCamera.position\);/);
  assert.match(app, /sky\.sun\.scale\.setScalar\(SKY_MESH_D\*Math\.sin\(angUse\/2\)\/6\);/);
  // Below the horizon, the borrowed mesh is hidden, never rendered.
  assert.match(app, /b\.mesh\.visible=ab\.alt\+ang\/2>0;/);
  assert.match(app, /sky\.sun\.visible=aa\.alt\+angD\/2>0&&cfg\.id!=='venus';/); /* polish28: no sharp disc through Venus cloud deck */
});

test('borrowed globes have independent illumination in a depth-preserving render pass', () => {
  // The borrow moves the mesh and its children onto layer 1 and records
  // the original layer mask for the return.
  assert.match(app, /rec\.layers\.push\(\{o:o,mask:o\.layers\.mask\}\);o\.layers\.set\(1\);/);
  assert.match(app, /rec\.layers\[k\]\.o\.layers\.mask=rec\.layers\[k\]\.mask;/);
  // The surface camera renders layer 1 and the surface Sun light lights it.
  assert.match(app, /worldCamera\.layers\.enable\(1\);/);
  assert.match(app, /_sky\.sunLight\.layers\.set\(0\);/);
  assert.match(app, /globeSun\.layers\.set\(1\)/);
  assert.match(app, /renderer\.autoClear=false;worldScene\.background=null;/);
  assert.match(app, /worldCamera\.layers\.set\(1\);draw\('celestial'\);/);
  assert.match(app, /worldCamera\.layers\.set\(0\);draw\('surface'\);/);
});

test('Pluto/Charon are wired as sky targets from each other', () => {
  // Charon's generated surface shows Pluto (was: tex 'moon', target null).
  assert.match(app, /pluto:'pluto'\}\[parent\.el\.id\]/);
  assert.match(app, /charon:'charon',pluto:'pluto'/);
  // Pluto/Charon have real New Horizons maps in TEX (FIX3 catalogue
  // audit); bodies with no resolved data keep the flat-colour branch.
  assert.match(app, /pluto:BASE\+'pluto_2k\.jpg'/);
  assert.match(app, /charon:BASE\+'charon_2k\.jpg'/);
  assert.match(app, /if\(TEX\[el\.id\]\)loadTex\(el\.id,mat\); else \{mat\.color\.set\(el\.color\|\|0x9ca3af\)/);
});

test('real globe texture assets exist (the borrowed meshes wear them)', () => {
  for (const f of ['jupiter_2k.jpg', 'saturn_2k.jpg', 'saturn_ring_alpha_2k.png',
    'earth_daymap_2k.jpg', 'earth_clouds_2k.jpg', 'neptune_2k.jpg',
    'uranus_2k.jpg', 'mars_2k.jpg', 'moon_lroc_2k.jpg', 'pluto_2k.jpg',
    'charon_2k.jpg'])
    assert.ok(existsSync(new URL('../assets/tex/' + f, import.meta.url)), f);
});

test('verification report states the borrowed mesh per sky body', () => {
  assert.match(app, /tex:'mesh:'\+b\.target,/);
  assert.match(app, /ringOpenDeg:b\.target==='saturn'&&sub\?\+Math\.abs\(sub\.lat\)\.toFixed\(2\):null/);
  // The sub-observer diagnostic survives (which face the globe shows).
  assert.match(app, /function skySubPoint\(observerId,target,ms,extraSpin\)/);
  assert.match(app, /var sub=skySubPoint\(cfg\.id,b\.target,ms,0\);/);
});

test('borrowed sky globes are oriented in the surface frame, pole correct', () => {
  // Owner report 2026-12-12: Earth from the Moon showed Antarctica at
  // the top of the disc. Cause: borrowed globes kept their observatory
  // spin (rotation.z = axial tilt in the ecliptic app frame), pointing
  // Earth's north pole almost straight at the Apollo-site observer.
  // The mesh (same real texture) is now oriented by the target's
  // body-fixed basis mapped into the observer's local scene frame.
  assert.match(app, /function surfSkyOrient\(mesh,observerId,targetId,ms\)/);
  assert.match(app, /surfSkyOrient\(b\.mesh,cfg\.id,b\.target,ms\);/);
  assert.match(app, /surfSkyOrient\(sky\.sun,cfg\.id,'sun',ms\);/);
  // updatePositions must not overwrite the borrowed attitude each frame.
  assert.match(app, /&&!borrowed\)\{rec\.mesh\.rotation\.y=/); /* polish24 hoisted guard, same condition */
  assert.match(app, /if\(!skyBorrowedHas\(sun\)\)sun\.rotation\.y=/);
  // Polish11: moon spin is a block (synchronous triaxial yaw lock);
  // the borrowed-attitude guard is the block condition.
  assert.match(app, /if\(!borrowedM\)\{/); /* polish24 hoisted guard */
  // Giant planets + Sun have IAU WGCCRE body-fixed bases. Polish12:
  // poles live in the single SPIN_POLE table (values pinned there and
  // in polish12 tests). Polish14: those are series BASE coefficients;
  // poleAtDeg evaluates the series and SURF_SPIN carries no a0/d0 copy.
  assert.match(app, /jupiter:\{a0:268\.056595,d0:64\.495303\}/);
  assert.match(app, /saturn:\{a0:40\.589,d0:83\.537\}/);
  assert.match(app, /uranus:\{a0:257\.311,d0:-15\.175\}/);
  assert.match(app, /neptune:\{a0:299\.36,d0:43\.46\}/);
  assert.match(app, /jupiter:\{w0:284\.95,rate:870\.536\}/);
  assert.match(app, /neptune:\{w0:249\.978,rate:541\.1397757\}/);
  assert.match(app, /var pp2=poleAtDeg\(id,d\),P2=surfPoleVec\(pp2\)/,
    'canonical basis pole is the series pole at the epoch');
  // Report carries the physical sub-observer point + rendered pole.
  assert.match(app, /physSubLatDeg:/);
  assert.match(app, /poleAltDeg:/);
});
