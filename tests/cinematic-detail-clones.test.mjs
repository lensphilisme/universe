// Cinematic detail-normal clones (universe-cinematic.js): materials
// with an identical (source, repeat, offset, rotation, anisotropy)
// share ONE clone — each clone is a separate GPU upload of the same
// 4096x4096 image (~85 MiB with mips). Different transforms or
// anisotropy still get distinct clones with the exact transform.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const sandbox = { window: {}, console };
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL('../universe-cinematic.js', import.meta.url), 'utf8'), sandbox);
const clone = sandbox.window.UniverseCinematic.detailNormalClone;

function fakeTexture(uuid) {
  return {
    uuid, anisotropy: 4, rotation: 0, needsUpdate: false,
    repeat: { x: 1, y: 1, copy(v) { this.x = v.x; this.y = v.y; } },
    offset: { x: 0, y: 0, copy(v) { this.x = v.x; this.y = v.y; } },
    clone() { const t = fakeTexture(uuid + '-clone-' + Math.random()); t.anisotropy = this.anisotropy; return t; },
  };
}
const nm = (rx, ry, ox, oy, rot) => ({ repeat: { x: rx, y: ry }, offset: { x: ox, y: oy }, rotation: rot });

test('identical transforms share one clone; visual transform preserved', () => {
  const cache = new Map(), steel = fakeTexture('steel');
  const a = clone(cache, steel, nm(2, 2, 0.5, 0, 0), 8);
  const b = clone(cache, steel, nm(2, 2, 0.5, 0, 0), 8);
  assert.equal(a, b, 'same key returns the same texture object');
  assert.equal(cache.size, 1);
  assert.deepEqual([a.repeat.x, a.repeat.y, a.offset.x, a.offset.y, a.rotation, a.anisotropy], [2, 2, 0.5, 0, 0, 8]);
  assert.equal(a.needsUpdate, true);
});

test('no-normalMap materials share the identity-transform clone', () => {
  const cache = new Map(), concrete = fakeTexture('concrete');
  const a = clone(cache, concrete, null, 8);
  const b = clone(cache, concrete, null, 8);
  assert.equal(a, b);
  assert.deepEqual([a.repeat.x, a.repeat.y, a.offset.x, a.offset.y], [1, 1, 0, 0]);
});

test('different repeat/offset/rotation/anisotropy/source get distinct clones', () => {
  const cache = new Map(), steel = fakeTexture('steel'), concrete = fakeTexture('concrete');
  const base = clone(cache, steel, nm(1, 1, 0, 0, 0), 8);
  assert.notEqual(clone(cache, steel, nm(3, 1, 0, 0, 0), 8), base, 'repeat differs');
  assert.notEqual(clone(cache, steel, nm(1, 1, 0.25, 0, 0), 8), base, 'offset differs');
  assert.notEqual(clone(cache, steel, nm(1, 1, 0, 0, 1.57), 8), base, 'rotation differs');
  assert.notEqual(clone(cache, steel, nm(1, 1, 0, 0, 0), 16), base, 'vehicle anisotropy differs');
  assert.notEqual(clone(cache, concrete, nm(1, 1, 0, 0, 0), 8), base, 'source differs');
  assert.equal(cache.size, 6);
});
