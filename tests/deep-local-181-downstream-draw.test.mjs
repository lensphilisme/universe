// deep-local-181: owner/browser 180 visuals 0 (gradient, plumes only).
// Downstream audit: materials/fog/depth/pass-order cannot erase opaque
// surface while depthTest plume draws; descendant hiding can. Pins:
// fail-open exterior reveal, cold-hide exemption in ground pad window,
// single-pass atmosphere layer isolation, eye x/z ownership, census.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('app.js'), model = read('lunx-model.js'), lodSrc = read('universe-scene-lod.js');

test('181 wiring: fail-open paths present', () => {
  assert.match(lodSrc, /function revealExterior\(\)/);
  assert.match(lodSrc, /r\.kind==='detail'\|\|r\.kind==='site'/);
  assert.match(model, /view==='ground'&&!\(missionT>10\)\)sceneLod\.revealExterior/);
  assert.ok(model.includes("mode?.()!=='ground')"));
  assert.match(model, /camMode==='ground'&&!\(missionT>10\)/);
  assert.match(app, /181 layer0 only/);
  assert.match(app, /worldCamera\.layers\.set\(0\);draw\('surface'\);\}finally\{worldCamera\.layers\.mask=_m181;_restoreShells183\(\);\}/); /*183 shell restore*/
  assert.match(app, /worldCamera\.position\.x=surfPos\.x;worldCamera\.position\.z=surfPos\.z;/);
  assert.match(app, /atmosphere\?\.mesh\)L9\.continuous\.atmosphere\.mesh\.layers\.set\(2\)/);
  assert.match(app, /pad181:\(\(\)=>/);
  assert.match(read('universe-build.js'), /2026-12-23-deep-local-188/);
});

// Real scene-LOD behaviour with mock THREE (cabin-residency harness shape)
class V3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}clone(){return new V3(this.x,this.y,this.z)}copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this}add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this}sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this}multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this}min(v){this.x=Math.min(this.x,v.x);this.y=Math.min(this.y,v.y);this.z=Math.min(this.z,v.z);return this}max(v){this.x=Math.max(this.x,v.x);this.y=Math.max(this.y,v.y);this.z=Math.max(this.z,v.z);return this}length(){return Math.hypot(this.x,this.y,this.z)}applyMatrix4(m){const e=m.elements,x=this.x,y=this.y,z=this.z;this.x=e[0]*x+e[4]*y+e[8]*z+e[12];this.y=e[1]*x+e[5]*y+e[9]*z+e[13];this.z=e[2]*x+e[6]*y+e[10]*z+e[14];return this}}
const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
class Box3{constructor(){this.min=new V3(1e9,1e9,1e9);this.max=new V3(-1e9,-1e9,-1e9)}isEmpty(){return this.max.x<this.min.x}setFromObject(o){const w=n=>{if(n._b){this.min.min(n._b.min);this.max.max(n._b.max)}for(const c of n.children||[])w(c)};w(o);return this}union(b){this.min.min(b.min);this.max.max(b.max);return this}getCenter(t){return t.copy(this.min).add(this.max).multiplyScalar(.5)}getSize(t){return t.copy(this.max).sub(this.min)}clone(){const b=new Box3();b.min.copy(this.min);b.max.copy(this.max);return b}}
const T={Vector3:V3,Box3,Matrix4:class{constructor(){this.elements=I.slice()}}};
let uid=0;
const obj=(name,extra={})=>({uuid:'u'+(++uid),name,children:[],parent:null,visible:true,userData:{},matrixWorld:{elements:I.slice()},updateWorldMatrix(){},add(c){c.parent=this;this.children.push(c);return this},...extra});
const mesh=(name,r)=>{const m=obj(name,{isMesh:true,material:{name:''},geometry:{attributes:{position:{count:12}},index:{count:12},boundingSphere:{center:new V3(),radius:r}}});m._b={min:new V3(-r,-r,-r),max:new V3(r,r,r)};return m};

test('181 revealExterior: detail/site unhide, cabin stays gated, authored-invisible untouched', () => {
  const sandbox={module:{exports:{}},console};sandbox.window=sandbox;
  vm.createContext(sandbox);vm.runInContext(lodSrc,sandbox);
  const api=sandbox.module.exports.createController(T,{constrained:true});
  const root=obj('Scene'),booster=obj('V26_Booster_visual_ROOT'),upper=obj('V26_Upper_stack_visual_ROOT');
  root.add(booster);root.add(upper);
  const tank=mesh('Tank_skin',0.01);booster.add(tank);           // detail, subpixel far
  const cabinG=obj('DragonCabin_Interior');upper.add(cabinG);
  const seat=mesh('Cabin_seat',0.5);cabinG.add(seat);            // cabin
  const authoredOff=mesh('Tank_hidden_authored',0.01);authoredOff.visible=false;booster.add(authoredOff);
  const pad=obj('ImportedPad');const apron=mesh('perimeter-fence-panel-1',0.01);pad.add(apron); // site
  api.classify({lunxRoot:root,importedPad:pad,padPos:new V3()});
  api.update({position:new V3(0,0,5000),fov:74},'ground',new V3(),640,0);
  assert.equal(tank.visible,false,'sensitivity: detail really hidden far/subpixel');
  assert.equal(seat.visible,false,'cabin hidden outside cabin view');
  const n=api.revealExterior();
  assert.ok(n>=1,'exterior records revealed: '+n);
  assert.equal(tank.visible,true,'detail exterior fail-open visible');
  assert.equal(seat.visible,false,'cabin still gated');
  assert.equal(authoredOff.visible,false,'authored-invisible never resurrected');
});
