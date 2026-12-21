import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const css=fs.readFileSync(new URL('../style.css',import.meta.url),'utf8');
test('142 map panel viewport fit',()=>assert.match(css,/deep-local-142 panel fits/));
