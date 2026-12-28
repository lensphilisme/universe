/* root243-earth: orbit Earth detail admission.
 * Root causes pinned here:
 * 1. Shared-texture registry swallowed a later essential consumer's
 *    priority: the first caller's queued hires/approach decode stayed
 *    held and the texture queue's join-promotion was unreachable.
 * 2. Atlas/cloud/night GPU-upload assigns were cancellable class.
 * 3. Hires cloud deck was only prepared on destination/approach,
 *    never on a flown ascent.
 * 4. Tile imagery was discarded when the DEM branch failed. */
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import R from '../universe-runtime.js';
import T from '../universe-earth-tiles.js';
const cont=readFileSync(new URL('../universe-continuous-earth.js',import.meta.url),'utf8');
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const settle=()=>new Promise(r=>setImmediate(r));

test('registry onJoin fires only for a true joiner of an in-flight entry',async()=>{
  const reg=R.createSharedTextureRegistry();
  let release;const gate=new Promise(r=>release=r);
  let firstJoins=0,secondJoins=0,thirdJoins=0;
  const tex={dispose(){}};
  const p1=reg.acquire('assets/tex/hires/earth-4k.jpg','globe:earth',
    async()=>{await gate;return tex;},{onJoin:()=>firstJoins++});
  const p2=reg.acquire('assets/tex/hires/earth-4k.jpg','continuous-earth',
    async()=>{throw Error('joiner load must never run');},
    {onJoin:()=>secondJoins++});
  assert.equal(firstJoins,0,'first caller is not a joiner');
  assert.equal(secondJoins,1,'essential joiner can promote the queued decode');
  release();
  assert.equal(await p1,tex);assert.equal(await p2,tex);
  const p3=reg.acquire('assets/tex/hires/earth-4k.jpg','late',
    async()=>tex,{onJoin:()=>thirdJoins++});
  assert.equal(thirdJoins,0,'loaded entry needs no promotion');
  assert.equal(await p3,tex);
});

test('queue join by key promotes a held hires job to essential',async()=>{
  // Mirror promotionAllowed: only essential runs while held.
  const q=R.createTextureQueue(1,p=>p<=R.BASE_TEX_PRIORITY.essential);
  const done=[];
  const approach=q.request(async()=>{done.push('approach');return 'approach';},
    R.BASE_TEX_PRIORITY.approach,{key:'shared:approach'});
  const hires=q.request(async()=>{done.push('atlas');return 'atlas';},
    R.BASE_TEX_PRIORITY.hires,{key:'shared:assets/tex/hires/earth-4k.jpg'});
  await settle();
  assert.deepEqual(done,[],'both held behind the gate');
  // Essential joiner re-requests the same key (root243 onJoin path).
  const joined=q.request(async()=>{throw Error('join start must not run');},
    R.BASE_TEX_PRIORITY.essential,{key:'shared:assets/tex/hires/earth-4k.jpg'});
  assert.equal(await joined,'atlas');
  assert.equal(await hires,'atlas');
  assert.deepEqual(done,['atlas'],'promoted atlas ran; approach still held');
  q.cancel('shared:approach');
  await assert.rejects(approach);
});

test('tile imagery survives DEM failure; both failing still rejects',async()=>{
  const image={dispose(){},image:{close(){}}};
  let demFailures=0;
  assert.deepEqual(
    await T.loadTilePair(()=>Promise.reject(Error('DEM missing')),
      async()=>image,()=>demFailures++),
    [null,image],'real imagery builds on coarse measured global DEM');
  assert.equal(demFailures,1);
  assert.deepEqual(
    await T.loadTilePair(async()=>42,async()=>{throw Error('image missing');}),
    [42,null],'real DEM builds on atlas');
  await assert.rejects(
    T.loadTilePair(()=>Promise.reject(Error('DEM missing')),
      async()=>{throw Error('image missing');}),/DEM missing/);
  await assert.rejects(
    T.loadTilePair(()=>Promise.reject(Error('DEM missing')),async()=>null),
    /DEM missing/,'no real data at all stays a failure, no fake tile');
});

test('continuous Earth essential chain: join promotion, uploads, clouds',()=>{
  assert.match(cont,/onJoin:\(\)=>\{try\{root\.UniverseRuntime\.queueTexture/);
  assert.match(cont,/essential:true,tag:'continuous-earth-atlas'/);
  assert.match(cont,/essential:true,tag:'continuous-earth-clouds'/);
  assert.match(cont,/essential:true,tag:'continuous-earth-night'/);
  assert.match(cont,/promoteAtlas\(admitH\);promoteClouds\(admitH\);admitNight\(admitH\);/); /* root264 sequencer priority atlas>clouds>night */
  assert.match(cont,/const promoteClouds=\(h\)=>\{/);
  assert.match(cont,/gate264\('clouds',reserve\)/,'cloud promotion census-guarded via root264 sequencer');
  assert.match(cont,/cloudWidth:state\.clouds\?\.material\?\.alphaMap/);
});

test('upload pump: essential oversize admits in critical window, restore still holds',()=>{
  assert.match(app,/\(restoring\|\|\(\(criticalWindow\|\|window\.__anticipateLevel==='critical'\)&&!job\.essential\)\)&&bytes>budget/);
  assert.match(app,/BASE_TEX_PRIORITY\.essential,\{key:'cloud-atlas:'\+item\.file/);
});
