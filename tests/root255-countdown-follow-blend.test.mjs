import {test} from 'node:test';import assert from 'node:assert';import fs from 'node:fs';
const s=fs.readFileSync(new URL('../universe-launch-cam.js',import.meta.url),'utf8');
test('root255 follow blend only after liftoff, no countdown dip',()=>{
 assert.ok(s.includes("followChanged && simT != null && simT > 0"));
 assert.ok(!s.includes("if (!sepKind && followChanged) sepKind = 'follow';"));
});
