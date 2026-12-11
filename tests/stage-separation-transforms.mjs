import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({console});
context.window=context;context.self=context;
vm.runInContext(readFileSync('lib/three.min.js','utf8'),context);
const T=context.THREE;assert.ok(T?.Vector3&&T?.Quaternion,'Actual vendored Three.js required');
const R=6371000;
context.UniverseContinuousEarth={R,position(alt,range,dx,dz){const theta=range/R,r=R+alt;return [r*Math.sin(theta)*dx,r*Math.cos(theta)-R,r*Math.sin(theta)*dz];}};
context.LC_M_PER_KM=6;context.surfCamera={position:new T.Vector3()};
const app=readFileSync('app.js','utf8');
const first=app.indexOf('function lcScenePos('),last=app.indexOf('var launchTelemetry=',first);
assert.ok(first>=0&&last>first);
vm.runInContext(app.slice(first,last),context);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
for(const continuous of [false,true])for(const altitude of [100,70000])for(const pitch of [0,Math.PI/6,Math.PI/2]){
 const range=altitude===100?300:120000;
 const L={continuous:{ready:continuous},padPos:v(12,3,-4),lzPos:v(500,3,-4),dirH:v(1,0,0),axis:v(0,0,-1),s1:new T.Group(),s2:new T.Group()};
 const st={upperAnchor:v(0,44.5,0)};
 const booster={position:[0,0,0],altitude,downrangeM:range,pitchRad:pitch,phase:'flip'};
 const snap={...booster,position:[0,0,0]};
 const base=context.lcScenePos(L,altitude,range,v()),q=new T.Quaternion().setFromAxisAngle(L.axis,Math.PI/2-pitch+(continuous?range/R:0));
 context.lcSeparatedStagePose(L,st,snap,booster);
 assert.ok(L.s1.position.distanceTo(base)<1e-7,'Booster release cannot change position');
 assert.ok(L.s2.position.distanceTo(base.clone().add(st.upperAnchor.clone().applyQuaternion(q)))<1e-7,'Upper-stage anchor must survive exact release');
 assert.ok(L.s1.quaternion.angleTo(q)<1e-7,'Booster inherits attitude at release');
 assert.ok(L.s2.quaternion.angleTo(q)<1e-7,'Upper stage inherits attitude at release');
 let previous=0;
 for(let i=1;i<=20;i++){
  const gap=i*.25;
  snap.altitude=altitude+gap*Math.sin(pitch);
  snap.downrangeM=range+gap*Math.cos(pitch);
  snap.position=[gap,0,0];
  context.lcSeparatedStagePose(L,st,snap,booster);
  const actual=L.s2.position.clone().sub(L.s1.position).sub(st.upperAnchor.clone().applyQuaternion(L.s2.quaternion));
  const axial=actual.dot(v(0,1,0).applyQuaternion(q));
  assert.ok(axial>previous-1e-5,'Initial separation must not close the axial gap');
  assert.ok(axial>gap*.75&&axial<gap*1.2,'Initial relative movement remains at physical metre scale');
  previous=axial;
 }
}
console.log('12 release configurations and 240 subsequent drift samples passed.');
