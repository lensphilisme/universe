import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('physical ephemeris snapshot ignores caches loaded mid-flight',async()=>{
 const w={};let resolveManifest;const hold=new Promise(resolve=>resolveManifest=resolve);
 const rows=[[2440587.5,100,200,300,0,0,0],[2440588.5,100,200,300,0,0,0]];
 const response=x=>({ok:true,json:async()=>x});
 const fetchMock=async path=>path==='assets/data/spice/manifest.json'?hold:path==='assets/data/spice/moon.json'?response({rows}):{ok:false};
 new Function('window','fetch',readFileSync(new URL('../universe-ephemeris.js',import.meta.url),'utf8'))(w,fetchMock);
 const E=w.UniverseEphemeris;assert.equal(E.pin().spiceBodies,0);
 resolveManifest(response({bodies:{'spice-moon':{file:'moon.json'}}}));
 for(let i=0;i<25;i++)await Promise.resolve();
 assert.equal(E.spiceLoaded(),1);assert.equal(E.get('spice-moon',0),null);assert.equal(E.pinnedInfo().spiceBodies,0);
 E.release();assert.equal(E.pinnedInfo(),null);const p=E.get('spice-moon',0);assert.ok(Math.hypot(p[0]-100,p[1]-300,p[2]+200)<1e-6);
 assert.equal(E.pin().spiceBodies,1);assert.ok(E.get('spice-moon',0));E.release();
});
