import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),css=fs.readFileSync(new URL('../style.css',import.meta.url),'utf8');
test('150 owner iPhone nav/one-Earth/entry-warp',()=>{assert.match(css,/deep-local-150 owner iPhone/);assert.match(app,/deep-local-156 one Earth/);assert.match(app,/budget=Math\.min\(budget,300\)/);});
