import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync(new URL('../universe-guidance.js',import.meta.url),'utf8');
test('137 LEO bank 30 lunar 65',()=>assert.match(src,/v>9000\?65:30/));
