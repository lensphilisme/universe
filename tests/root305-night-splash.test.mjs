/* root305 night splash: crumpled collapsed cloth, wet/env/line
 * opacity by real light, persistent waterline ring. Law:
 * moonlight = illum x sin(Moon alt) x night, exactly 0 Moon
 * below horizon/new Moon/daylight; daylight authored values
 * exact; descent (collapse=0) geometry unchanged. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-entry-aero.js');
await import('../universe-dragon-return.js');
await import('../universe-recovery.js');
const R = globalThis.UniverseRecovery;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('root305 cloth light: daylight exact, Moon-down airglow only', () => {
  assert.equal(R.clothLight305({ daylight01: 1, moonDotUp: 1, moonIllum: 1 }), 1);
  assert.equal(R.clothLight305({ daylight01: 0, moonDotUp: -0.5, moonIllum: 1 }), 0.04,
    'full Moon below horizon: env airglow only');
  assert.equal(R.clothLight305({ daylight01: 0, moonDotUp: 0.9, moonIllum: 0 }), 0.04,
    'new Moon up: same');
  assert.ok(Math.abs(R.clothLight305(
    { daylight01: 0, moonDotUp: 0.85, moonIllum: 1 }) - (0.04 + 0.5 * 0.85)) < 1e-12);
  const rec = read('universe-recovery.js');
  assert.match(rec, /strings\.material\.opacity=\.67\*Math\.sqrt\(lineLight304\(h\)\)/,
    'line opacity by actual light, daylight .67 exact');
  assert.match(rec, /cloth\.material\.envMapIntensity=\.35\*clothLight305\(h\)/,
    'cloth env by actual light, daylight .35 exact');
  assert.match(rec, /setScalar\(1-h\.collapse\*\(h\.water\?\.30:\.08\)\)/,
    'wet collapsed cloth darkens, descent colour 1');
});

class V3 { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;} }
class Attr { constructor(a,n){this.array=a;this.itemSize=n;this.count=a.length/n;}
  setUsage(){return this;}
  setXYZ(i,x,y,z){this.array[i*3]=x;this.array[i*3+1]=y;this.array[i*3+2]=z;}
  setXYZW(i,x,y,z,w){const a=this.array;a[i*4]=x;a[i*4+1]=y;a[i*4+2]=z;a[i*4+3]=w;}
  getX(i){return this.array[i*3];}getY(i){return this.array[i*3+1];}
  getZ(i){return this.array[i*3+2];} }
class Obj { constructor(){this.children=[];this.visible=true;
    this.position=new V3();this.rotation={x:0,y:0,z:0};this.name='';this.userData={};this.frustumCulled=true;this.renderOrder=0;}
  add(o){this.children.push(o);} }
class Geo { constructor(){this.attributes={};this.index=null;}
  setAttribute(n,a){this.attributes[n]=a;}
  setIndex(i){this.index=i;} setDrawRange(){}
  computeVertexNormals(){} }
class Mat { constructor(o={}){Object.assign(this,o);
    this.color={v:1,setRGB(){},copy(){return this;},
      multiplyScalar(s){this.v=s;return this;},
      clone(){return {copy(){return this;},multiplyScalar(s){this.v=s;return this;}};},
      setScalar(s){this.v=s;return this;}}; } }
class Mesh extends Obj { constructor(g,m){super();this.geometry=g;this.material=m;} }
const T305 = { Group:Obj, BufferGeometry:Geo, BufferAttribute:Attr,
  Float32BufferAttribute:Attr, Mesh, LineSegments:Mesh, Points:Mesh,
  MeshStandardMaterial:Mat, LineBasicMaterial:Mat, PointsMaterial:Mat,
  MeshBasicMaterial:Mat,
  Color:class{constructor(c){this.c=c;}},
  DynamicDrawUsage:1, DoubleSide:2 };
const main305 = { phase:'main', mainFraction:1, qPa:22, t:10,
  canopy:{ phase:'main', inflation:1, pressureFactor:1 } };
function flown305(snap){
  const rec = R.create(T305, new Obj(), new V3(0,0,0), 3.7);
  const out = { ...rec.update(snap) };
  const cloth = rec.objects[0].geometry.attributes.position.array;
  const pts = [];
  for (let k=0;k<out.count;k++) for (let i=0;i<64*13;i++){
    const id=(k*64*13+i)*3; pts.push([cloth[id],cloth[id+1],cloth[id+2]]); }
  return { out, pts, rec };
}
const aged = { ...main305, waterContact:true, floating:true,
  canopyCollapse:1, contactAgeS:30, contactSpeedMps:8.9,
  flotation302:{ equilibriumDraftM:1.02 } };

test('root305 aged splash: crumpled cloth at waterline, extent bounds it', () => {
  const { out, pts } = flown305({ ...aged, daylight01:0,
    sunDotUp:-0.9, moonDotUp:-0.5, moonIllum:1 });
  assert.equal(out.count, 4);
  assert.equal(out.floating, true);
  assert.ok(Math.abs(out.draftM - 1.02) < .001);
  const maxR = Math.max(...pts.map(p => Math.hypot(p[0], p[2])));
  const maxY = Math.max(...pts.map(p => p[1]));
  const minY = Math.min(...pts.map(p => p[1]));
  assert.ok(maxR <= out.clothExtentRadiusM + 1e-9,
    'extent bounds crumpled cloth ' + maxR + ' <= ' + out.clothExtentRadiusM);
  assert.ok(out.extentRadiusM > 11 && out.extentRadiusM < 15,
    'subject capsule+raft ' + out.extentRadiusM);
  assert.ok(maxY < 2.2, 'cloth low, not hovering ' + maxY);
  /* waterline = draft 1.02 above shield datum; troughs settle
   * to it, crests pile above: cloth sits IN surface */
  assert.ok(minY >= 1.02 && minY < 1.10, 'troughs at waterline ' + minY);
  assert.ok(maxY > minY + .15, 'fold relief, not flat petal ' + (maxY-minY));
  const inside = pts.filter(p => Math.hypot(p[0],p[2]) < 1.9 && p[1] < 3.7);
  assert.equal(inside.length, 0, 'no cloth through hull');
  assert.ok(out.slackM > 10, 'lines slack ' + out.slackM);
  /* asymmetry: per-canopy centre radii differ (no neat flower) */
  const centres = [0,1,2,3].map(k => {
    const s = pts.slice(k*64*13, (k+1)*64*13);
    const mx = s.reduce((a,p)=>a+p[0],0)/s.length;
    const mz = s.reduce((a,p)=>a+p[2],0)/s.length;
    return Math.hypot(mx, mz); });
  assert.ok(Math.max(...centres) - Math.min(...centres) > .5,
    'canopy centres asymmetric ' + centres.map(v=>v.toFixed(2)).join(','));
});

test('root305 material state by light: Moon-down dim, daylight authored', () => {
  const down = flown305({ ...aged, daylight01:0, sunDotUp:-0.9,
    moonDotUp:-0.5, moonIllum:1 });
  const up = flown305({ ...aged, daylight01:0, sunDotUp:-0.9,
    moonDotUp:0.85, moonIllum:1 });
  const day = flown305({ ...aged, daylight01:1, sunDotUp:0.85,
    moonDotUp:0.85, moonIllum:1 });
  const lineOp = f => f.rec.objects[1].material.opacity;
  const env = f => f.rec.objects[0].material.envMapIntensity;
  assert.ok(Math.abs(lineOp(day) - .67) < 1e-12, 'daylight line opacity exact');
  assert.ok(Math.abs(env(day) - .35) < 1e-12, 'daylight cloth env exact');
  assert.ok(lineOp(down) < .2, 'Moon-down lines faint ' + lineOp(down));
  assert.ok(env(down) < .02, 'Moon-down cloth env airglow ' + env(down));
  assert.ok(lineOp(up) > lineOp(down) * 2, 'Moon-up lines readable');
  assert.ok(env(up) > env(down) * 5, 'Moon-up cloth env by moonlight');
  assert.equal(down.out.moonlight303.moonlightLevel, 0);
  assert.ok(Math.abs(up.out.moonlight303.moonlightLevel - .85) < 1e-9);
});

test('root305 descent unchanged + waterline ring present', () => {
  const open = R.extentOf(main305, 4);
  assert.ok(open.extentRadiusM > 38 && open.topM > 55,
    'descent cluster law intact');
  const rec = read('universe-recovery.js');
  assert.match(rec, /root305 persistent waterline ring/);
  assert.match(rec, /ring305=h\.floating\?/);
  assert.doesNotMatch(rec, /lift\*\.36\*c/, '26 m collapsed ring stays gone');
});
