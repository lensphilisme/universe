import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../lib/three-r180/build/three.core.js';import '../universe-return-visual.js';
const V=globalThis.UniverseReturnVisual;
test('visual section clips actual triangles and interpolates UVs without mutating source',()=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,1,0,1],2));g.setIndex([0,1,2]);g.computeVertexNormals();
 const q=V.clipVisualGeometry(T,g,new T.Matrix4(),0);assert.ok(q&&!q.hidden);assert.notEqual(q.geometry,g);assert.equal(q.geometry.index.count,6);assert.equal(g.attributes.position.getY(0),-1);
 for(let i=0;i<q.geometry.attributes.position.count;i++){assert.ok(q.geometry.attributes.position.getY(i)>=-1e-6);assert.ok(q.geometry.attributes.uv.getY(i)>=.5-1e-6);}
 assert.equal(V.clipVisualGeometry(T,g,new T.Matrix4(),2).hidden,true);assert.equal(V.clipVisualGeometry(T,g,new T.Matrix4(),-2).geometry,g);
});
