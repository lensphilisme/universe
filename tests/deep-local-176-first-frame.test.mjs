/* deep-local-176: owner 175 first frame threw
 * "_ec157.tangentAltitude is not a function" — attach published
 * {ready:false}, set group/origin, then awaited DEM/atlas/clouds
 * before assigning frame methods. Contract: state complete and
 * safe from publication, at every await point. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function fakeTHREE(pendingLoads) {
  class Vec { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
    clone(){return new Vec(this.x,this.y,this.z);}
    set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
    setScalar(v){return this.set(v,v,v);}
    copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}
    add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z);}
    sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z);}
    multiplyScalar(v){return this.set(this.x*v,this.y*v,this.z*v);}
    applyQuaternion(){return this;}
    normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;
      return this.set(this.x/n,this.y/n,this.z/n);} }
  class Mat3 { set(){return this;} copy(){return this;}
    multiply(){return this;} transpose(){return this;}
    setFromMatrix4(){return this;} }
  class Obj { constructor(){this.children=[];this.parent=null;
      this.visible=true;this.position=new Vec();
      this.quaternion={identity(){return this;},copy(){return this;},
        setFromAxisAngle(){return this;}};
      this.scale=new Vec(1,1,1);
      this.layers={mask:1,set(n){this.mask=1<<n;}};
      this.userData={};}
    add(c){c.parent=this;this.children.push(c);return this;}
    remove(c){this.children=this.children.filter(x=>x!==c);
      c.parent=null;return this;}
    updateMatrix(){} }
  class Mesh extends Obj { constructor(g,m){super();
    this.geometry=g;this.material=m;} }
  return { Vector3:Vec, Group:Obj, Mesh,
    Matrix3:Mat3, Matrix4:class{makeRotationFromQuaternion(){return this;}},
    BufferGeometry:class{setAttribute(){} setIndex(){}
      computeVertexNormals(){} dispose(){}},
    Float32BufferAttribute:class{},
    MeshStandardMaterial:class{constructor(o){Object.assign(this,o);} dispose(){}},
    SRGBColorSpace:'srgb', NoColorSpace:'', DoubleSide:2,
    BackSide:1, FrontSide:0, RepeatWrapping:1,
    LinearMipmapLinearFilter:1, LinearFilter:1,
    TextureLoader:class{load(path,ok){pendingLoads.push({path,ok});}} };
}
const tex = path => ({ url:path, image:{width:2048,height:1024},
  anisotropy:1, needsUpdate:false, dispose(){} });
const tick = () => new Promise(r=>setImmediate(r));

/* The exact owner first-frame calls (app renderSurfaceFrame),
 * plus every other pre-ready caller: exit, launch altitude,
 * recorder residency, sun, precompile census. */
function firstFrame(state, T, camY) {
  const worldCamera = { position:new T.Vector3(0,camY,0) };
  assert.ok(state.group, 'group published');
  const alt = state.tangentAltitude(worldCamera);
  assert.ok(Number.isFinite(alt) && alt >= 0, 'altitude finite');
  state.tilesHeld = false;
  state.pose([state.origin.x, state.origin.y-6371000, state.origin.z],
    null, {x:0,y:0,z:0}, alt);
  state.applyLod(alt/1000);
  void state.atmosphere; /* background branch reads it */
  state.updateAltitude(alt, 1766296800000);
  assert.ok(state.depthNear(alt, 10) > 0);
  state.setSun(new T.Vector3(0,1,0), 1);
  assert.ok(state.residency() && typeof state.residency() === 'object');
  assert.ok(Array.isArray(state.precompileObjects()));
  state.tiles?.update?.(worldCamera);
  /* exitLaunch passes an array offset */
  state.pose([state.origin.x, state.origin.y-6371000, state.origin.z],
    null, [0,0,0], 0);
  state.applyLod(0);
  assert.ok(Number.isFinite(state.group.position.y),
    'array offset must not NaN the Earth group');
  return alt;
}

test('176 first frame during every attach await point', async () => {
  const pendingLoads = [];
  const T = fakeTHREE(pendingLoads);
  let resolveDem;
  globalThis.UniverseTerrain = { loadGlobal: () =>
    new Promise(r => { resolveDem = r; }) };
  delete globalThis.UniverseRuntime;
  delete globalThis.UniverseEarthTiles;
  delete globalThis.UniversePhysicalAtmosphere;
  delete globalThis.UniverseCloudAtlas;
  delete globalThis.UniverseQueueTextureUpload;
  const CE = require('../universe-continuous-earth.js');
  const L = { padPos:new T.Vector3(0,0,0) };
  const group = { userData:{}, add(){} };
  const scene = new T.Group();
  const attachP = CE.attach(T, L, group, scene);
  const state = L.continuous;
  assert.ok(state, 'published synchronously');
  assert.equal(state.ready, false);
  for (const m of ['tangentAltitude','pose','applyLod',
      'updateAltitude','depthNear','setSun','residency',
      'precompileObjects'])
    assert.equal(typeof state[m], 'function', m + ' from publication');
  for (const f of ['group','origin','lodNear','altKm','tilesHeld',
      'tiles','globe','clouds','surface','globeFar','atmosphere',
      'atlas','photo','relief'])
    assert.ok(f in state, f + ' field from publication');
  /* Await 1: DEM pending — the owner crash point. */
  assert.equal(firstFrame(state, T, 120), 120);
  resolveDem({ width:2, height:2, heights:[0,0,0,0] });
  await tick(); await tick();
  /* Await 2: daymap atlas pending. */
  assert.ok(pendingLoads.length >= 1, 'atlas load started');
  firstFrame(state, T, 5000);
  pendingLoads.shift().ok(tex('assets/tex/earth_daymap_2k.jpg'));
  for (let i=0;i<50 && !state.globe;i++) await tick();
  /* Await 3: cloud map pending (globe built, clouds absent). */
  assert.ok(state.globe, 'globe layer filled in');
  firstFrame(state, T, 200000);
  assert.ok(pendingLoads.length >= 1, 'cloud load started');
  pendingLoads.shift().ok(tex('assets/tex/earth_clouds_2k.jpg'));
  const done = await attachP;
  assert.equal(done, state, 'same state object throughout');
  assert.equal(state.ready, true);
  assert.ok(state.clouds && state.globeFar && state.surface);
  firstFrame(state, T, 400000);
  assert.equal(state.applyLod(4000), false, 'far LOD beyond band');
  assert.equal(state.globeFar.visible, true);
  assert.equal(state.surface.visible, false);
  assert.equal(state.applyLod(0), true, 'near LOD returns');
  delete globalThis.UniverseTerrain;
});

test('176 contract pinned in source; stamp bumped', () => {
  const cont = read('universe-continuous-earth.js');
  const make = cont.indexOf('makeState176(T,L,group,scene)');
  const publish = cont.indexOf('L.continuous=state');
  assert.ok(make >= 0 && publish > make,
    'complete state built before publication');
  assert.ok(!cont.includes('const state={ready:false}'),
    'partial-state publication deleted');
  const app = read('app.js');
  assert.ok(app.includes('_ec157.tangentAltitude(worldCamera)'),
    'frame caller unchanged: contract fixed, not call patched');
  assert.ok(read('universe-build.js')
    .includes("STAMP = '2026-12-23-deep-local-188'"));
  assert.ok(read('simulation.html')
    .includes('content="2026-12-23-deep-local-188"'));
});
