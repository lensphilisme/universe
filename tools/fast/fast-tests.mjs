#!/usr/bin/env node
/* Fast deterministic test runner for Universe.
   - Subsets: positional regex, --suite <name>, --changed-minutes <N>, --first <N>
   - Parallel pool (--jobs, default 3: this VM is ~1.5 shared CPU, more jobs thrash)
   - Pass cache keyed by sha256(test file + every local file it references).
     A cached pass is only reused when test AND all referenced deps are byte-identical.
     Fails are never cached. --no-cache disables, --force re-runs but rewrites cache.
   - Deterministic: sorted file order, TZ=UTC, FORCE_COLOR=0, per-file timeout.
   Usage:
     node tools/fast/fast-tests.mjs --list
     node tools/fast/fast-tests.mjs moon guidance          # regex OR
     node tools/fast/fast-tests.mjs --suite moon --jobs 4
     node tools/fast/fast-tests.mjs --changed-minutes 30    # tests whose deps changed
     node tools/fast/fast-tests.mjs --json /tmp/out.json --timeout 90
   Exit 0 iff every selected test passes (cached counts as pass). */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import {spawn} from 'node:child_process'; import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const TESTDIR=path.join(ROOT,'tests');
const CACHE=path.join(ROOT,'tools/fast/.cache/test-cache.json');
const SUITES={moon:/moon|lunar|tli|tei|capture|transfer/i,guidance:/guidance|phasing|departure|window/i,
 earth:/earth|orbit|entry|reentry|descent|chute|splash/i,perf:/perf|memory|census|residency|fps|budget/i,
 separation:/separation|observation|simulation|css-world/i,vehicle:/falcon|dragon|capsule|stage|booster|heavy/i,
 sky:/sky|star|catalogue|ephemeris/i,audio:/audio|cue/i};
const args=process.argv.slice(2),opt={jobs:3,timeout:60,cache:true,force:false,list:false,json:null,first:0,changed:0,suite:null};
const pats=[];
for(let i=0;i<args.length;i++){const a=args[i];
 if(a==='--jobs')opt.jobs=+args[++i]; else if(a==='--timeout')opt.timeout=+args[++i];
 else if(a==='--no-cache')opt.cache=false; else if(a==='--force')opt.force=true;
 else if(a==='--list')opt.list=true; else if(a==='--json')opt.json=args[++i];
 else if(a==='--first')opt.first=+args[++i]; else if(a==='--changed-minutes')opt.changed=+args[++i];
 else if(a==='--suite')opt.suite=args[++i];
 else if(a==='--help'||a==='-h'){console.log('see header of tools/fast/fast-tests.mjs; suites:',Object.keys(SUITES).join(','));process.exit(0);}
 else pats.push(new RegExp(a,'i'));}
let files=fs.readdirSync(TESTDIR).filter(f=>f.endsWith('.test.mjs')).sort();
if(opt.suite){if(!SUITES[opt.suite]){console.error('unknown suite',opt.suite,Object.keys(SUITES));process.exit(2);}
 files=files.filter(f=>SUITES[opt.suite].test(f));}
if(pats.length)files=files.filter(f=>pats.some(p=>p.test(f)));
/* dependency extraction: any quoted ../x or ./x path in the test source */
const depCache=new Map();
function depsOf(file){const src=fs.readFileSync(path.join(TESTDIR,file),'utf8');const deps=new Set();
 for(const m of src.matchAll(/['"`](\.\.?\/[^'"`]+)['"`]/g)){
  const p=path.resolve(TESTDIR,m[1].split('?')[0]);
  try{if(fs.statSync(p).isFile())deps.add(p);}catch{}}
 return [...deps].sort();}
function hashFile(p){const st=fs.statSync(p),k=p+'|'+st.size+'|'+st.mtimeMs;
 if(!depCache.has(k))depCache.set(k,crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'));
 return depCache.get(k);}
function keyOf(file){const h=crypto.createHash('sha256');h.update(file);h.update(hashFile(path.join(TESTDIR,file)));
 for(const d of depsOf(file)){h.update(path.relative(ROOT,d));h.update(hashFile(d));}return h.digest('hex');}
if(opt.changed){const cut=Date.now()-opt.changed*60000;
 files=files.filter(f=>{const all=[path.join(TESTDIR,f),...depsOf(f)];
  return all.some(p=>fs.statSync(p).mtimeMs>=cut);});}
if(opt.first)files=files.slice(0,opt.first);
if(opt.list){console.log(files.join('\n'));console.log(`# ${files.length} tests`);process.exit(0);}
let cache={};try{cache=JSON.parse(fs.readFileSync(CACHE,'utf8'));}catch{}
const results=new Map(),queue=[];
for(const f of files){const k=keyOf(f);
 if(opt.cache&&!opt.force&&cache[k]?.pass)results.set(f,{file:f,pass:true,cached:true,ms:cache[k].ms,key:k});
 else queue.push({f,k});}
const t0=Date.now();let idx=0;
function runOne({f,k}){return new Promise(res=>{const s=Date.now();
 const ch=spawn(process.execPath,[path.join(TESTDIR,f)],{cwd:ROOT,
  env:{...process.env,TZ:'UTC',FORCE_COLOR:'0',NODE_NO_WARNINGS:'1'}});
 let out='';const cap=d=>{out=(out+d).slice(-20000);};ch.stdout.on('data',cap);ch.stderr.on('data',cap);
 const to=setTimeout(()=>{ch.kill('SIGKILL');out+='\nTIMEOUT '+opt.timeout+'s';},opt.timeout*1000);
 ch.on('close',code=>{clearTimeout(to);const ms=Date.now()-s;
  results.set(f,{file:f,pass:code===0,cached:false,ms,key:k,tail:code===0?undefined:out.split('\n').slice(-25).join('\n')});
  if(code===0&&opt.cache)cache[k]={pass:true,ms,file:f};res();});});}
await Promise.all(Array.from({length:Math.min(opt.jobs,queue.length||1)},async()=>{
 while(idx<queue.length)await runOne(queue[idx++]);}));
if(opt.cache){fs.mkdirSync(path.dirname(CACHE),{recursive:true});
 fs.writeFileSync(CACHE,JSON.stringify(cache,null,1));}
const all=files.map(f=>results.get(f)),pass=all.filter(r=>r.pass),fail=all.filter(r=>!r.pass);
const cached=all.filter(r=>r.cached),wall=((Date.now()-t0)/1000).toFixed(1);
for(const r of fail)console.log(`\nFAIL ${r.file} ${(r.ms/1000).toFixed(1)}s\n${r.tail}`);
console.log(`\n${pass.length}/${all.length} pass (${cached.length} cached, ${all.length-cached.length} run) `+
 `${fail.length} fail, wall ${wall}s, jobs ${opt.jobs}`);
console.log('slowest:',[...all].filter(r=>!r.cached).sort((a,b)=>b.ms-a.ms).slice(0,10)
 .map(r=>`${r.file} ${(r.ms/1000).toFixed(1)}s`).join(' | ')||'(all cached)');
if(opt.json)fs.writeFileSync(opt.json,JSON.stringify({wallS:+wall,jobs:opt.jobs,results:all},null,1));
process.exit(fail.length?1:0);
