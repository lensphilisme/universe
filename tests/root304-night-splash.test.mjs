/* root304 night splash integration: lunx-model Moon forwarding,
 * sky-dome/atmosphere night law, suspension-line dimming.
 * Root303 owed: (1) snapshot forwarding moonDotUp/moonIllum
 * beside daylight01, (2) root302 pin to root303 law,
 * (3) ocean flight proof, (4) blue-grey sky dome at Sun -63
 * and bright-white lines Moon-down. Law unchanged: moonlight
 * level = phase x sin(Moon alt) x night, exactly 0 Moon below
 * horizon/new Moon/daylight; daylight sky/lines unchanged. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../universe-recovery.js');
const CE = (await import('../universe-continuous-earth.js')).default;
const R = globalThis.UniverseRecovery;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('root304 lunx-model forwards rv Moon state beside daylight01', () => {
  const model = read('lunx-model.js');
  assert.match(model,
    /daylight01:Number\.isFinite\(r\.daylight01\)\?r\.daylight01:null,sunDotUp:Number\.isFinite\(r\.sunDotUp\)\?r\.sunDotUp:null,moonDotUp:Number\.isFinite\(r\.moonDotUp\)\?r\.moonDotUp:null,moonIllum:Number\.isFinite\(r\.moonIllum\)\?r\.moonIllum:null,/,
    'physicalReturnSnapshot carries moonDotUp/moonIllum from rv');
  const rec = read('universe-recovery.js');
  assert.match(rec, /moonDotUp:Number\.isFinite\(s\.moonDotUp\)\?s\.moonDotUp:/,
    'recovery snapshot fields win over the app bridge');
});

test('root304 sky solar: Moon-down night exactly 0 at surface', () => {
  assert.equal(CE.skySolar304(0, 0, 0), 0,
    'night, Moon below horizon: no solar floor, near-black sky');
  assert.equal(CE.skySolar304(0, 0, 10), 0);
  assert.ok(Math.abs(CE.skySolar304(0, 0.85, 0) - 0.255) < 1e-12,
    'full Moon up: moonlit-sky term, readable dark blue-grey');
  assert.ok(Math.abs(CE.skySolar304(0, 0.075, 0) - 0.0225) < 1e-12,
    'crescent: barely above Moon-down');
});

test('root304 sky solar: daylight unchanged, limb law restored by altitude', () => {
  assert.equal(CE.skySolar304(1, 0, 0), 1, 'daylight surface exactly 1');
  assert.equal(CE.skySolar304(1, 1, 0), 1, 'daylight + Moon up still exactly 1');
  assert.equal(CE.skySolar304(undefined, 0, 0), 1,
    'unknown Sun state invents no darkness');
  assert.equal(CE.skySolar304(0, 0, 120), 1,
    'orbit altitude: full solar limb/terminator law');
  const mid = CE.skySolar304(0, 0, 70);
  assert.ok(mid > 0 && mid < 1, '20-120 km blend, not a phase switch: ' + mid);
  assert.ok(CE.skySolar304(0.5, 0, 0) === 0.5, 'twilight partial');
});

test('root304 line light: daylight exact, Moon-down faint airglow only', () => {
  assert.equal(R.lineLight304({ daylight01: 1, moonDotUp: 1, moonIllum: 1 }), 1,
    'daylight lines authored colour unchanged');
  assert.equal(R.lineLight304({ daylight01: 0, moonDotUp: -0.3, moonIllum: 1 }), 0.06,
    'full Moon below horizon: airglow factor only, no white lines');
  assert.equal(R.lineLight304({ daylight01: 0, moonDotUp: 0.9, moonIllum: 0 }), 0.06,
    'new Moon up: same');
  assert.ok(Math.abs(R.lineLight304(
    { daylight01: 0, moonDotUp: 0.85, moonIllum: 1 }) - (0.06 + 0.5 * 0.85)) < 1e-12,
    'full Moon up: lines readable by moonlight');
  assert.ok(R.lineLight304({ daylight01: 0, moonDotUp: 0.5, moonIllum: 0.15 }) < 0.1,
    'crescent lines stay dim');
  const rec = read('universe-recovery.js');
  assert.match(rec, /strings\.material\.color\.copy\(lineBase304\)\.multiplyScalar\(lineLight304\(h\)\)/,
    'line material dimmed in update(), every canopy/contact state');
  assert.match(rec, /color:0xdad4bc,opacity:\.67/,
    'authored line colour/opacity untouched');
});

test('root304 app sky wiring: solar/background/fog/dome by Sun+Moon', () => {
  const app = read('app.js');
  assert.match(app, /_ec157\.setSun\(dirYPTemp\(_sky177\.last\.sun\.yaw,_sky177\.last\.sun\.pitch\),_day304\)/,
    'surface shell solar = local daylight01, not blanket 1');
  assert.match(app, /backgroundDay:_sky304Bg\.copy\(_cfgBgColor\.set\(_cfg157\.sky\)\)\.lerp\(_sky304Night,_nf304\)/,
    'background blends day sky to airglow/moonlit night by Sun alt');
  assert.match(app, /dayMix:\(1-_nf304\)\+_nf304\*\(\.02\+\.30\*_lvl304\)/,
    'fog dayMix follows night + moonlight');
  assert.match(app, /_sky304Night\.setRGB\(\.004\+\.030\*_lvl304,\.006\+\.042\*_lvl304,\.010\+\.065\*_lvl304\)/,
    'night bg = airglow + moonlit sky, airglow only Moon-down');
  assert.match(app, /cont\.setSun\?cont\.setSun\(sd,_day304\)/,
    'destination shell solar = daylight at ship radial');
  assert.match(app, /setMoon\?\.\(\{x:_ml303\.moonDir\[0\],y:_ml303\.moonDir\[1\],z:_ml303\.moonDir\[2\]\},_ml303\.moonIllum,_ml303\.moonlightLevel\)/,
    'destination moonlight level reaches sky law');
  assert.match(app, /uMoon304:\{value:0\}/, 'dome moonlight uniform defaults 0');
  assert.match(app, /night304=uNightCol\+uEarth\*\(\(vec3\(\.0012,\.0020,\.0032\)\+vec3\(\.030,\.042,\.065\)\*uMoon304\)/,
    'dome night = airglow + moonlit sky only if Moon up');
  assert.match(app, /sky\.dome\.material\.uniforms\.uNight\.value=s01\(\(-_ml303\.sunAltDeg\+1\)\/19\)/,
    'dome night law driven in flight, not launch-gated stale');
  assert.doesNotMatch(app, /_ec157\.setSun\(dirYPTemp\(_sky177\.last\.sun\.yaw,_sky177\.last\.sun\.pitch\),1\)/,
    'blanket solar=1 surface call gone');
});

test('root304 continuous-earth: stored daylight/level, altitude re-drive', () => {
  const ce = read('universe-continuous-earth.js');
  assert.match(ce, /function skySolar304\(daylight01,moonLevel,altKm\)/);
  assert.match(ce, /state\._day304=clamp168\(irradiance,0,1\)/,
    'setSun irradiance is local daylight01');
  assert.match(ce, /state\._moonLevel304=clamp168\(level,0,1\)/);
  assert.match(ce, /skySolar304\(state\._day304,state\._moonLevel304,state\.altKm\)/,
    'shell solar from daylight + moon level + altitude');
  assert.match(ce, /state\._applySky304\?\.\(\); \/\*root304 altitude/,
    'updateAltitude re-drives shell solar');
  /* root303 ocean law intact */
  assert.match(ce, /float moonAmt303=uMoonIllum303\*max\(moonMu303,0\.\);/);
  assert.match(ce, /earth-photo-root289\+303/, 'program cache key unchanged');
});

/* root304 expansion (owner): splash parachute collapse +
 * floating. Root cause: collapsed cloth centres sat ~26 m out
 * (lift*.36 term) outside a shrunk 5.4 m framing subject, so
 * splash framed capsule alone as a black disc; lines pooled
 * far away; no draft/heave/slack recorder truth. Heavy waves
 * skipped by owner order: light analytic field + cheap bob. */
await import('../universe-entry-aero.js');
await import('../universe-dragon-return.js');
class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;}}
class Attr{constructor(a,n){this.array=a;this.itemSize=n;this.count=a.length/n;}
  setUsage(){return this;}
  setXYZ(i,x,y,z){this.array[i*3]=x;this.array[i*3+1]=y;this.array[i*3+2]=z;}
  setXYZW(i,x,y,z,w){const a=this.array;a[i*4]=x;a[i*4+1]=y;a[i*4+2]=z;a[i*4+3]=w;}
  getX(i){return this.array[i*3];}getY(i){return this.array[i*3+1];}
  getZ(i){return this.array[i*3+2];}}
class Geo{constructor(){this.attributes={};}
  setAttribute(n,a){this.attributes[n]=a;}setIndex(i){this.index=i;}
  setDrawRange(){}computeVertexNormals(){}}
class Obj{constructor(){this.children=[];this.position=new V3();
    this.rotation={x:0,y:0,z:0};this.visible=true;this.userData={};}
  add(o){this.children.push(o);}}
class Mesh extends Obj{constructor(g,m){super();this.geometry=g;this.material=m;}}
class Col{constructor(c){this.c=c;}clone(){return new Col(this.c);}
  copy(o){this.c=o.c;return this;}multiplyScalar(){return this;}}
const T304={Group:Obj,Mesh,LineSegments:Mesh,Points:Mesh,
  BufferGeometry:Geo,BufferAttribute:Attr,Float32BufferAttribute:Attr,
  Color:Col,
  MeshStandardMaterial:class{constructor(o){Object.assign(this,o);
    if(o&&o.emissive!==undefined)this.emissive=new Col(o.emissive);}},
  MeshBasicMaterial:class{constructor(o){Object.assign(this,o);}},
  LineBasicMaterial:class{constructor(o){Object.assign(this,o);
    this.color=new Col(o.color);}},
  PointsMaterial:class{constructor(o){Object.assign(this,o);
    this.color={setRGB(){}};}},
  DynamicDrawUsage:1,DoubleSide:2};
const main304={phase:'main',mainFraction:1,qPa:22,t:10,
  canopy:{phase:'main',inflation:1,pressureFactor:1}};
function flown304(snap){
  const rec=R.create(T304,new Obj(),new V3(0,0,0),3.7);
  const out={...rec.update(snap)};
  const cloth=rec.objects[0].geometry.attributes.position.array;
  const lines=rec.objects[1].geometry.attributes.position.array;
  const pts=[],lpts=[];
  for(let k=0;k<out.count;k++)for(let i=0;i<64*13;i++){
    const id=(k*64*13+i)*3;pts.push([cloth[id],cloth[id+1],cloth[id+2]]);}
  for(let i=0;i<out.count*16*16;i++)
    lpts.push([lines[i*3],lines[i*3+1],lines[i*3+2]]);
  return{out,pts,lpts};}

test('root304 collapse: cloth drapes beside hull on water, not 26 m ring',()=>{
  const down=flown304({...main304,waterContact:true,floating:true,
    canopyCollapse:1,contactAgeS:30,contactSpeedMps:8.9,
    flotation302:{equilibriumDraftM:1.02}});
  assert.equal(down.out.count,4,'canopy persists at aged contact');
  assert.equal(down.out.floating,true);
  assert.ok(down.out.centreWidthM<8,'centres beside hull '+down.out.centreWidthM);
  assert.ok(down.out.extentRadiusM>11&&down.out.extentRadiusM<15,
    'subject capsule+collapsed cloth '+down.out.extentRadiusM);
  const maxR=Math.max(...down.pts.map(p=>Math.hypot(p[0],p[2])));
  const maxY=Math.max(...down.pts.map(p=>p[1]));
  const minY=Math.min(...down.pts.map(p=>p[1]));
  assert.ok(maxR<=down.out.clothExtentRadiusM+1e-9,'extent bounds cloth');
  assert.ok(maxY<2.2,'cloth low on water, not hovering rigid: '+maxY);
  assert.ok(minY>0,'cloth not below capsule-base datum: '+minY);
  const inside=down.pts.filter(p=>Math.hypot(p[0],p[2])<1.9&&p[1]<3.7);
  assert.equal(inside.length,0,'no cloth through hull');
  assert.ok(down.out.slackM>10,'lines slack excess reported '+down.out.slackM);
  const lineLow=down.lpts.filter(p=>p[1]<1.6).length;
  assert.ok(lineLow>down.lpts.length*.35,
    'lines pool/slack near water '+lineLow+'/'+down.lpts.length);
  assert.ok(Math.abs(down.out.draftM-1.02)<.001,'draft from flotation model');
  assert.ok(Math.abs(down.out.freeboardM-(3.7-1.02))<.001,'freeboard');
  assert.equal(down.out.spray,0,'spray decayed by +30 s');
  assert.equal(down.out.sprayPeakM,0);
});

test('root304 collapse sequence: contact/+5/+30/+120 spread+settle',()=>{
  const ages=[0,5,30,120].map(age=>flown304({...main304,
    waterContact:true,floating:true,contactAgeS:age,
    canopyCollapse:age===0?0:1-Math.exp(-Math.max(0,age-1)/2.5),
    contactSpeedMps:8.9,flotation302:{equilibriumDraftM:1.02}}).out);
  assert.equal(ages[0].collapse,0,'contact instant canopy still open');
  assert.ok(ages[1].collapse>.75&&ages[1].collapse<1,'+5 s collapsing '+ages[1].collapse);
  assert.ok(ages[2].collapse>.99,'+30 s collapsed');
  assert.ok(ages[3].spread304>ages[2].spread304,'raft spreads as it settles');
  assert.ok(ages[3].extentRadiusM>ages[2].extentRadiusM);
  assert.ok(ages[0].topM>40&&ages[2].topM<2,'crown falls to waterline');
  assert.ok(ages[0].sprayPeakM>=0&&ages[2].sprayPeakM===0,'spray decays');
});

test('root304 land contact: canopy collapses on ground, never floats',()=>{
  const land=flown304({...main304,surfaceContact:true,waterContact:false,
    floating:false,canopyCollapse:1,contactAgeS:30});
  assert.equal(land.out.count,4);
  assert.equal(land.out.water,false);
  assert.equal(land.out.floating,false,'land never floats');
  assert.equal(land.out.draftM,null,'no draft on land');
  assert.equal(land.out.spread304,1,'no raft spread on land');
  const maxY=Math.max(...land.pts.map(p=>p[1]));
  assert.ok(maxY<1.6,'cloth piled on ground '+maxY);
  const st=R.state({...main304,surfaceContact:true,canopyCollapse:1,contactAgeS:30});
  assert.equal(st.floating,false);assert.equal(st.water,false);
});

test('root304 descent unchanged + recorder/framing wiring',()=>{
  const open=R.extentOf(main304,4);
  assert.ok(open.extentRadiusM>38&&open.topM>55,'descent cluster law intact');
  assert.equal(open.centreWidthM>20,true);
  const app=read('app.js');
  assert.match(app,/collapse304:\(function\(\)\{try\{var r=window\.__recovery304;/,
    'recorder collapse/slack/draft/heave fields');
  assert.match(app,/UniverseRecovery\.extentOf\(_rs286,4\)/,
    'standalone framing from recovery geometry law');
  assert.doesNotMatch(app,/36\*Math\.max\(\.3,Math\.min\(1,_rs286\.mainFraction/,
    'root286 shrunk splash subject guess gone');
  const model=read('lunx-model.js');
  assert.match(model,/flotation302:r\.flotation302\|\|null/,
    'guidance draft forwarded to recovery');
  const rec=read('universe-recovery.js');
  assert.match(rec,/root\.__recovery304=out;/,'recovery recorder bridge');
  assert.doesNotMatch(rec,/lift\*\.36\*c/,'26 m collapsed ring term gone');
});
