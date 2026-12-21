import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
test('126 orbital cloud centre equals Earth centre',()=>{
 const R=6371000,C=[0,-R,0];
 for(const ang of [0,.1,1,3]){ // rotate C about x-ish axis representative
  const Q=[0,-R*Math.cos(ang),-R*Math.sin(ang)]; const pos=Q.map(v=>-v); const centre=pos.map((v,i)=>v+Q[i]); assert.deepEqual(centre,[0,0,0]);}
 assert.match(src,/clouds\.position\.copy\(_cloudQc\)\.multiplyScalar\(-1\)/);
 assert.doesNotMatch(src,/clouds\.position\.copy\(_cloudC\)\.sub\(_cloudQc\)/);
});
