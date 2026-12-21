import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('canopy visual fraction equals reefing',()=>{assert.match(read('universe-dragon-return.js'),/mainReefS\)\*\(1-\(capsuleAssembly\?\.canopyCollapse\|\|0\)\),drogueFraction/);});
test('debris visual bound to physics fragment position',()=>{const s=read('universe-return-visual.js');assert.match(s,/pf\.positionM\[0\]-snapshot\.position\[0\]/);assert.match(s,/log1p\(dist\)/);});
