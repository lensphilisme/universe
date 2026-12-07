import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../lib/three-r180/build/three.core.js';import '../universe-return-visual.js';
const V=globalThis.UniverseReturnVisual;
test('visual section clips actual triangles and interpolates UVs without mutating source',()=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,1,0,1],2));g.setIndex([0,1,2]);g.computeVertexNormals();
 const q=V.clipVisualGeometry(T,g,new T.Matrix4(),0);assert.ok(q&&!q.hidden);assert.notEqual(q.geometry,g);assert.equal(q.geometry.index.count,6);assert.equal(g.attributes.position.getY(0),-1);
 for(let i=0;i<q.geometry.attributes.position.count;i++){assert.ok(q.geometry.attributes.position.getY(i)>=-1e-6);assert.ok(q.geometry.attributes.uv.getY(i)>=.5-1e-6);}
 assert.equal(V.clipVisualGeometry(T,g,new T.Matrix4(),2).hidden,true);assert.equal(V.clipVisualGeometry(T,g,new T.Matrix4(),-2).geometry,g);
});

test('source triangle partitions preserve triangle count, UVs and material groups',()=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([1,0,0,2,0,0,1,1,0,-1,2,0,-2,2,0,-1,3,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],2));g.setIndex([0,1,2,3,4,5]);g.addGroup(0,3,0);g.addGroup(3,3,1);g.computeVertexNormals();
 const parts=V.partitionGeometry(T,g,new T.Matrix4(),new T.Vector3(),2,4,'shell');
 assert.equal(parts.length,2);assert.equal(parts.reduce((n,p)=>n+p.triangles,0),2);assert.deepEqual(parts.map(p=>p.materialIndex),[0,1]);assert.equal(g.index.count,6);
 for(const p of parts){assert.equal(p.geometry.attributes.uv.count,3);assert.equal(p.geometry.attributes.position.count,3);assert.ok(p.size>0);}
});
test('fragment wake fades with elapsed time and different sizes',()=>{assert.equal(V.fragmentAge(1,2),0);assert.equal(V.fragmentAge(3,2),1);assert.ok(V.wakeStrength(1,2,.2)<V.wakeStrength(1,2,2));assert.ok(V.wakeStrength(1,8,1)<V.wakeStrength(1,1,1));assert.equal(V.wakeStrength(0,1,1),0);});

test('secondary spatial split does not duplicate or remove original triangles',()=>{const g=new T.BoxGeometry(2,2,2);const p=V.partitionGeometry(T,g,new T.Matrix4(),new T.Vector3(),1,2,'secondary');assert.ok(p.length>1);assert.equal(p.reduce((n,x)=>n+x.triangles,0),g.index.count/3);assert.ok(p.every(q=>q.geometry.attributes.uv.count===q.geometry.attributes.position.count));});

test('fragment spread, deformation and cloud cooling are deterministic and time-dependent',()=>{const a=V.fragmentMotion(1,2,.8,4,2,4),b=V.fragmentMotion(4,2,.8,4,2,4);assert.equal(a.dt,0);assert.equal(a.spread,0);assert.ok(b.spread>0&&b.lag>0&&b.bend>0);assert.deepEqual(b,V.fragmentMotion(4,2,.8,4,2,4));assert.notEqual(b.spread,V.fragmentMotion(4,2,.8,7,2,4).spread);assert.ok(V.cloudStrength(.8,1)>V.cloudStrength(.8,6));assert.equal(V.cloudStrength(0,1),0);});
