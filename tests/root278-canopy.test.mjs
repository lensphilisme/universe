import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-recovery.js');
const R = globalThis.UniverseRecovery;

/* root278 CANOPY: root276 audit F1-F4 + splash proof (main
 * cropped / capsule out of frame at need 62 m landscape, splash
 * extent stuck at 32.3 m, sway/wind/flutter under-reported, kit
 * vehicle had no recovery report). Fix is in universe-recovery.js
 * only: one geometry() law (flutter+sway+wind+tilt bounds,
 * collapse shrinks the framing extent to capsule+collapsed
 * cloth while clothExtentRadiusM keeps the physical spread) and
 * frameNeedM(), the exact perspective fit over the whole cloth
 * envelope for the app integrator. Cloth loop/physics untouched.
 * Proof below projects the REAL update() cloth vertices. */

// --- minimal THREE stub (same shape as root276 audit check.mjs) ---
class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;} }
class Attr { constructor(arr,itemSize){this.array=arr;this.itemSize=itemSize;
    this.count=arr.length/itemSize;this.needsUpdate=false;}
  setUsage(){return this;}
  setXYZ(i,x,y,z){this.array[i*3]=x;this.array[i*3+1]=y;this.array[i*3+2]=z;}
  setXYZW(i,x,y,z,w){const a=this.array;a[i*4]=x;a[i*4+1]=y;a[i*4+2]=z;a[i*4+3]=w;}
  getX(i){return this.array[i*3];} getY(i){return this.array[i*3+1];}
  getZ(i){return this.array[i*3+2];} }
class Geo { constructor(){this.attributes={};}
  setAttribute(n,a){this.attributes[n]=a;}
  setIndex(i){this.index=i;} setDrawRange(){} computeVertexNormals(){} }
class Obj { constructor(){this.children=[];this.position=new V3();
    this.rotation={x:0,y:0,z:0};this.visible=true;this.userData={};}
  add(o){this.children.push(o);} }
class Mesh extends Obj { constructor(g,m){super();this.geometry=g;this.material=m;} }
const T = { Group:Obj, Mesh, LineSegments:Mesh, Points:Mesh,
  BufferGeometry:Geo, BufferAttribute:Attr, Float32BufferAttribute:Attr,
  MeshStandardMaterial:class{constructor(o){Object.assign(this,o);}},
  MeshBasicMaterial:class{constructor(o){Object.assign(this,o);}},
  LineBasicMaterial:class{constructor(o){Object.assign(this,o);}},
  PointsMaterial:class{constructor(o){Object.assign(this,o);}},
  DynamicDrawUsage:1, DoubleSide:2 };

const HEIGHT = 4; // capsule section height (audit sensitivity value)
function flown(snapshot){
  const body = new Obj();
  const rec = R.create(T, body, new V3(0,0,0), HEIGHT);
  const out = { ...rec.update(snapshot) };
  const cloth = rec.objects[0].geometry.attributes.position.array;
  const pts = [];
  for (let k = 0; k < out.count; k++)
    for (let i = 0; i < 64 * 13; i++){
      const id = (k * 64 * 13 + i) * 3;
      pts.push([cloth[id], cloth[id+1], cloth[id+2]]);
    }
  return { out, pts };
}
const main = { phase:'main', mainFraction:1,
  canopy:{phase:'main', inflation:1, pressureFactor:1}, qPa:22, t:10 };

function maxNdc(pts, report, aspect, elevDeg, azDeg, dist){
  const target = [0, report.topM * .42, 0];
  const el = elevDeg * Math.PI/180, az = azDeg * Math.PI/180;
  const cam = [dist*Math.cos(el)*Math.cos(az),
    target[1] + dist*Math.sin(el), dist*Math.cos(el)*Math.sin(az)];
  let f = target.map((v,i) => v - cam[i]);
  const fl = Math.hypot(...f); f = f.map(v => v/fl);
  let right = [-f[2], 0, f[0]];
  const rl = Math.hypot(...right) || 1; right = right.map(v => v/rl);
  const up = [right[1]*f[2]-right[2]*f[1], right[2]*f[0]-right[0]*f[2],
    right[0]*f[1]-right[1]*f[0]];
  const tanV = Math.tan(Math.PI/6), tanH = tanV * aspect;
  let mx = 0, my = 0;
  for (const p of pts){
    const d = p.map((v,i) => v - cam[i]);
    const z = d[0]*f[0] + d[1]*f[1] + d[2]*f[2];
    assert.ok(z > 0, 'point behind camera');
    mx = Math.max(mx, Math.abs(
      (d[0]*right[0]+d[1]*right[1]+d[2]*right[2]) / (z*tanH)));
    my = Math.max(my, Math.abs(
      (d[0]*up[0]+d[1]*up[1]+d[2]*up[2]) / (z*tanV)));
  }
  return { mx, my };
}
const capsulePts = [];
for (let i = 0; i < 16; i++){
  const a = i * Math.PI/8;
  for (const y of [0, 2, 4])
    capsulePts.push([1.85*Math.cos(a), y, 1.85*Math.sin(a)]);
}

test('root278 extent/top bound the real cloth (sway/wind/flutter)', () => {
  const snaps = [
    main, { ...main, qPa:100 },
    { ...main, qPa:100, weather:{eastMps:20, northMps:20} },
    { ...main, weather:{eastMps:5, northMps:-8} },
    { phase:'drogue', drogueFraction:1, qPa:200,
      canopy:{phase:'drogue', inflation:1, pressureFactor:1} },
    { ...main, mainFraction:.15,
      canopy:{phase:'main', inflation:.15, pressureFactor:1} },
    { ...main, waterContact:true, canopyCollapse:1, contactAgeS:30 },
  ];
  for (const snap of snaps)
    for (const t of [0, 1.3, 2.7, 5.1, 9.4]){
      const { out, pts } = flown({ ...snap, t });
      assert.ok(out.count > 0);
      const maxR = Math.max(...pts.map(p => Math.hypot(p[0], p[2])));
      const maxY = Math.max(...pts.map(p => p[1]));
      assert.ok(out.clothExtentRadiusM >= maxR - 1e-9,
        `cloth extent ${out.clothExtentRadiusM} < vertex radius ${maxR}`);
      assert.ok(out.topM >= maxY - 1e-9,
        `top ${out.topM} < vertex y ${maxY}`);
      if (!out.collapse)
        assert.equal(out.extentRadiusM, out.clothExtentRadiusM);
    }
  const calm = R.extentOf(main, HEIGHT);
  const wind = R.extentOf(
    { ...main, weather:{eastMps:20, northMps:20} }, HEIGHT);
  assert.ok(calm.extentRadiusM > 38, 'main extent ' + calm.extentRadiusM);
  assert.ok(wind.extentRadiusM > calm.extentRadiusM + 4,
    `wind ${wind.extentRadiusM} vs calm ${calm.extentRadiusM}`);
  assert.ok(calm.topM > 55, 'main top with tilt/flutter ' + calm.topM);
});

test('root278 whole cluster+capsule fits at frameNeedM (portrait+landscape, 0/42/53 deg)', () => {
  const snaps = [
    ['main calm', main],
    ['main wind', { ...main, qPa:100, weather:{eastMps:20, northMps:20} }],
    ['drogue', { phase:'drogue', drogueFraction:1, qPa:200,
      canopy:{phase:'drogue', inflation:1, pressureFactor:1} }],
    ['reef .15', { ...main, mainFraction:.15,
      canopy:{phase:'main', inflation:.15, pressureFactor:1} }],
  ];
  for (const [name, snap] of snaps)
    for (const t of [0, 2.7, 5.1]){
      const { out, pts } = flown({ ...snap, t });
      const all = [...pts, ...capsulePts];
      for (const [label, aspect] of [['portrait', 375/640],
                                     ['landscape', 1280/720]])
        for (const elev of [0, 42, 53]){
          const need = R.frameNeedM(out, { aspect,
            upDotU: Math.sin(elev * Math.PI/180) });
          for (const az of [0, 37, 90]){
            const { mx, my } = maxNdc(all, out, aspect, elev, az, need);
            assert.ok(mx <= 1.001 && my <= 1.001,
              `${name} t${t} ${label} elev${elev} az${az} need${need.toFixed(1)} ndc ${mx.toFixed(3)}/${my.toFixed(3)}`);
          }
        }
    }
  // The cropped root276 flight: landscape need was 62 m.
  const g = R.extentOf(main, HEIGHT);
  const land53 = R.frameNeedM(g, { aspect:1280/720,
    upDotU: Math.sin(53*Math.PI/180) });
  const port53 = R.frameNeedM(g, { aspect:375/640,
    upDotU: Math.sin(53*Math.PI/180) });
  assert.ok(land53 > 72 && land53 < 95, 'landscape 53 need ' + land53);
  assert.ok(port53 > 127, 'portrait 53 need beats audit-required 126.6: ' + port53);
});

test('root278 collapse extent (root304: capsule+collapsed canopy subject)', () => {
  const open = R.extentOf(main, HEIGHT);
  const half = R.extentOf({ ...main, waterContact:true,
    canopyCollapse:.5, contactAgeS:3 }, HEIGHT);
  const down = R.extentOf({ ...main, waterContact:true,
    canopyCollapse:1, contactAgeS:30 }, HEIGHT);
  assert.ok(open.extentRadiusM > half.extentRadiusM &&
            half.extentRadiusM > down.extentRadiusM,
    `${open.extentRadiusM} > ${half.extentRadiusM} > ${down.extentRadiusM}`);
  /* root304 owner order supersedes root278 capsule-only
   * splash shrink: draped cloth beside hull is in the subject,
   * extent is the truthful cloth extent (~13 m, was 32.3 m
   * ring 26 m out / 5.4 m shrunk subject). */
  assert.ok(down.extentRadiusM > 11 && down.extentRadiusM < 15,
    'splash extent capsule+collapsed cloth ' + down.extentRadiusM);
  assert.equal(down.extentRadiusM, down.clothExtentRadiusM);
  assert.ok(down.centreWidthM < 8,
    'cloth centres beside hull ' + down.centreWidthM);
  assert.ok(down.topM > .5 && down.topM < 2,
    'collapsed cloth pile top (was .09) ' + down.topM);
  // root304: splash need fits capsule+collapsed cloth; chosen
  // mode/direction exact, pull-back only (portrait binds).
  for (const aspect of [375/640, 1280/720])
    for (const elev of [0, 42, 53]){
      const need = R.frameNeedM(down, { aspect,
        upDotU: Math.sin(elev*Math.PI/180) });
      assert.ok(need > 17 && need < 48, `splash need ${need} aspect ${aspect} elev ${elev}`);
      const { mx, my } = maxNdc(capsulePts, down, aspect, elev, 37,
        Math.max(24, need));
      assert.ok(mx <= 1 && my <= 1, 'capsule fits at framing distance');
    }
});

test('root278 kit path: extentOf report + lunx returnPose recovery field', () => {
  const kit = R.extentOf({ phase:'main', mainFraction:1, qPa:100,
    canopy:{phase:'main', inflation:1, pressureFactor:1},
    weather:{eastMps:5, northMps:0} }, HEIGHT);
  assert.equal(kit.count, 4);
  assert.ok(kit.extentRadiusM > 38 && kit.topM > 55);
  assert.ok(R.frameNeedM(kit, { aspect:375/640,
    upDotU: Math.sin(53*Math.PI/180) }) > 127);
  assert.equal(R.frameNeedM({ count:0 }, { aspect:1 }), 0);
  const lunx = fs.readFileSync(new URL('../lunx-model.js', import.meta.url), 'utf8');
  assert.match(lunx, /extentOf\(snap\)/, 'kit returnPose carries recovery');
  assert.match(lunx, /return \{[^}]*recovery/, 'recovery in returnPose report');
});
