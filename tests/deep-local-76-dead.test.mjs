import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

/* deep-local-76 dead-helper deletion (modules only; universe-physics.js
 * and app.js excluded). Each binding below was defined inside an
 * IIFE/function scope and had exactly one code occurrence in its file
 * (the definition; comments/strings blanked for the count), or only
 * writes and no reads, so no caller, export, QA or globalThis surface
 * could reach it. Same-name bindings in other modules (Sim.vUnit,
 * app.js hasAncestor, other clamp copies) are separate scopes and stay.
 * Pins: absence of the dead binding, presence of its live neighbours,
 * and parseability of every edited file. */
const DEAD={
 'universe-anticipate.js':[/\bisPadPhase\b/],
 'universe-cabin-hero.js':[/\binFrame\b/,/\bplanPoints\b/,/,P=seat1\.getCenter/],
 'universe-cues.js':[/\bMISS_ALT_M\b/,/function clamp\(/],
 'universe-env.js':[/function lerp\(/],
 'universe-falcon.js':[/\baccel2\b/,/\bvgoEst\b/,/\btGo2\b/,/\bbrakeAccel\b/,
   /\btargetEnergy\b/,/\bsideSepTime\b/,/\bs2StartTime\b/],
 'universe-realism.js':[/\blat0\b/,/\blon0\b/],
 'universe-scene-lod.js':[/\bhasAncestor\b/,/\blastScanView\b/,/\blastScanPos\b/],
 'universe-scenery-lod.js':[/\bextraKey\b/],
 'universe-sim.js':[/var sign\s*=/],
 'universe-vehicle-detail.js':[/\bmedian\s*=/],
 'universe-return-visual.js':[/\blast\s*=/],
};
const LIVE={
 'universe-anticipate-flight.js':[/function isBurstPhase\(/], /* deep-local-82 moved */
 'universe-cabin-hero.js':[/const C=B\.getCenter/,/H=head\.getCenter/,/\bseat1\b/],
 'universe-cues.js':[/function finite\(/,/\bDROGUE\b/,/\bMAIN\b/],
 'universe-env.js':[/function clamp01\(/,/function smoothstep\(/],
 'universe-falcon.js':[/\bprofileBrake\b/,/\bs2StartVelocity\b/,/\bsidesAttached\b/,/\bvhDes\b/],
 'universe-realism.js':[/function localPatch\(/,/surfaceGeo\(bodyId,lat,lon,dx,dz\)/],
 'universe-scene-lod.js':[/function walkBounded\(/,/\blastScanAt\b/,/\blastView\b/],
 'universe-scenery-lod.js':[/\blastExtras\b/,/sameExtras/],
 'universe-sim.js':[/function propagate\(/,/vUnit: vUnit/],
 'universe-vehicle-detail.js':[/const low=samples\[/,/,high=samples\[/],
 'universe-return-visual.js':[/let wasActive=false,built=false/,/wasActive=active;return report\(\)/],
};

test('76 dead helpers/consts stay deleted, live neighbours stay',()=>{
 /* deep-local-98: whole retarget/transit modules deleted, not just helpers */
 for(const f of ['universe-retarget.js','universe-transit.js'])
  assert.equal(fs.existsSync(new URL('../'+f,import.meta.url)),false,f+' deleted');
 for(const [file,pats] of Object.entries(DEAD)){
  const src=read(file);
  for(const re of pats) assert.doesNotMatch(src,re,`${file} still contains dead ${re}`);
 }
 for(const [file,pats] of Object.entries(LIVE)){
  const src=read(file);
  for(const re of pats) assert.match(src,re,`${file} lost live ${re}`);
 }
});

test('76 edited modules still parse',()=>{
 for(const file of Object.keys(DEAD)){
  assert.doesNotThrow(()=>new vm.Script(read(file),{filename:file}),file);
 }
});
