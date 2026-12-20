/* Cached ephemeris vectors: SPICE bodies (primary), legacy Horizons moon
 * vectors, and the independent Voyager cache — 25.6 MiB of JSON in total.
 *
 * Batch 4 (plan 3.2): nothing is fetched at script-eval any more. Loading
 * starts only when start() is called — from the entry-picker choice in
 * app.js (either mode), from a QA/deep-link path that skips the picker, or
 * from pin() when a physical flight begins. Until then get() returns null
 * and every caller uses its calculated-ephemeris fallback, exactly as it
 * already did while the downloads were in flight. If the picker is never
 * chosen, none of these bytes are ever downloaded or parsed.
 *
 * Once started, caches load SEQUENTIALLY (polish23: SPICE, legacy
 * and Voyager used to fetch+parse in parallel, and SPICE fetched
 * every body in one Promise.all — 25.6 MiB of JSON parse stacked
 * on the entry/launch load the picker choice just started).
 * SPICE first because get() prefers it; every body parse yields
 * a turn, so no stretch monopolises the main thread. Same data,
 * same atomic SPICE landing, later completion.
 * Behaviour once loaded is unchanged, including SPICE landing atomically
 * (all bodies or none) and the per-cache error reporting below. */
(function(){'use strict';
const data=new Map(),base='assets/data/ephemeris/';
/* Polish31 residency: rows were retained as 231,215 nested JS arrays
 * (1,618,505 doubles, ~24.7 MiB heap measured in Node). The same
 * doubles in one flat Float64Array per body are ~12.4 MiB — identical
 * values, identical interpolation arithmetic, half the heap iOS must
 * hold beside the vehicle. Row i, column c is flat[i*7+c]. */
/* deep-local-104 row/retention caps, sized from the real files
 * (audited: 10 SPICE bodies, 8,765 rows each except spice-moon
 * 52,585; 23 legacy moons x 4,321; Voyager 2 x 181 — every row
 * exactly 7 finite numbers, longest number token 22 chars,
 * longest body string 359 chars, 231,215 rows / ~13 MiB of flat
 * doubles retained across all caches). MAX_ROWS is ~2.5x the
 * largest real body (hourly rows for ~15 years), MAX_RETAINED_ROWS
 * ~1.7x the real retained total, so no real file is cut; past a
 * cap the body/cache fails closed to the calculated fallback. */
const MAX_ROWS=131072,MAX_ROW_FIELDS=16,MAX_RETAINED_ROWS=393216;
let retainedRows=0;
function claimRows(flat){
 const n=flat.length/7;
 if(retainedRows+n>MAX_RETAINED_ROWS)return false;
 retainedRows+=n;return true;
}
function flattenRows(rows){
 /* deep-local-98: unbounded row count allocated rows*7 doubles
    before any budget; non-monotonic epochs made dt<=0 and the
    interpolation returned NaN states instead of null.
    deep-local-104: row cap tightened 1,000,000 -> MAX_ROWS and
    fields capped (a streamed/json() row with millions of fields
    was retained whole although only 7 are read). */
 if(!Array.isArray(rows)||rows.length<2||rows.length>MAX_ROWS)return null;
 const flat=new Float64Array(rows.length*7);
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  if(!r||r.length<7||r.length>MAX_ROW_FIELDS)return null;
  for(let c=0;c<r.length;c++){if(!Number.isFinite(r[c]))return null;if(c<7)flat[i*7+c]=r[c];}
  if(i>0&&!(flat[i*7]>flat[(i-1)*7]))return null;
 }
 return flat;
}
/* Polish24 frame-loop audit: the same body at the same epoch is
 * solved several times per frame (observatory position, planet
 * centre correction over its moons, destination loop, telemetry).
 * interpMemo is a single-entry-per-key exact-epoch memo: a repeat
 * at the identical ms copies the retained state out (deep-local-102:
 * one reused state object per key, overwritten on a miss, never
 * exposed), and an advancing clock simply overwrites the entry.
 * dataGen bumps on
 * every cache landing / pin / release so a memo can never serve a
 * pre-load or pre-pin source. Nulls are never memoised. */
let dataGen=0;
const interpMemo=new Map(),fullArcMemo=new Map();
const spiceData=new Map();let spiceSource=null;
let started=false,settled=false,startPromise=null;
// One macrotask turn, so a pending frame can render between body parses.
// MessageChannel rather than setTimeout: timers are throttled in a hidden
// tab, which would stall the sequential loops if the user switches away
// mid-load; a channel message is not.
const yieldTurn=()=>new Promise(resolve=>{
 if(typeof MessageChannel!=='undefined'){
  const channel=new MessageChannel();
  channel.port1.onmessage=()=>{channel.port1.close?.();channel.port2.close?.();resolve();};
  channel.port2.postMessage(0);
 }else setTimeout(resolve,0);
});

/* deep-local-88: every fetch (headers AND body json) is bounded.
 * The caches load sequentially, so one hung manifest/body used to
 * stall every later cache and start() never settled — settled
 * stayed false and the fallback state was never honestly final.
 * 15 s per file (the tile-load bound); abort cancels the real
 * request and the race settles the loader even if a fetch ignores
 * the signal. A timeout lands in each cache's existing failure
 * path: SPICE stays atomic-or-absent, a legacy body is skipped
 * with its load-issue, Voyager stays silent — and the remaining
 * caches still load. Same data, same order, no quality cut. */
const FETCH_TIMEOUT_MS=15000;
/* deep-local-103: chunked body streaming bound. deep-local-102 capped
 * only the DECLARED content-length; an undeclared/chunked body, a
 * lying small length, or a gzip body whose decompressed size exceeds
 * its declared compressed size went straight to r.json(), which
 * buffers the whole body + decoded text + parsed graph before
 * flattenRows' row cap ever runs — reproduced with a 40 MiB chunked
 * body draining in full and landing. Bodies are now read through
 * body.getReader(), counting decompressed bytes as they arrive
 * and cancelling the reader the moment the cap (or the
 * chunk-count bound, so an endless run of zero/tiny chunks cannot
 * spin past the deadline in microtasks) is exceeded. An oversize
 * chunk is never copied or retained. (deep-local-104 replaced the
 * whole-body buffer + JSON.parse with the incremental row parser
 * below, so no whole-body text/graph is built either.) Caps are unchanged in effect
 * for real data: bodies keep the 32 MiB bound (largest real cache
 * file is the ~5.4 MiB spice-moon.json); manifests, ~2.7 KiB real,
 * get 1 MiB so a corrupt manifest cannot allocate a body-sized
 * parse graph before its keys are sliced. The single 15 s timer is
 * the OVERALL deadline (headers + whole body, not per chunk, so a
 * slow drip cannot extend it); on expiry it aborts the request and
 * cancels the active reader, and a body that resolves after expiry
 * is cancelled unread — a truncated body is never parsed. Non-ok
 * and declared-oversize bodies are cancelled instead of being left
 * to download in parallel with the sequential loaders. Where the
 * platform offers no reader (older Safari / test mocks), arrayBuffer
 * is size-checked before decode/parse and json() remains the last
 * fallback; those paths cannot bound the initial allocation, only
 * the decode/parse amplification and retention after it. */
const BODY_MAX_BYTES=33554432,MANIFEST_MAX_BYTES=1048576,MAX_BODY_CHUNKS=65536;
function cancelBody(r){
 try{const p=r&&r.body&&typeof r.body.cancel==='function'?r.body.cancel():null;
  if(p&&typeof p.catch==='function')p.catch(()=>{});}catch(e){}
}
/* deep-local-104: streaming row parser — the within-cap parse-graph
 * amplification deep-local-103 left. Reproduced before the fix, all
 * inside the byte caps and landing or draining in full: an 11.4 MiB
 * body carrying 4M empty objects in a pad field built a ~233 MiB
 * heap graph through JSON.parse before flattenRows discarded it;
 * 1.5M tiny rows (30.4 MiB) built ~130 MiB before the row cap
 * rejected them; one row with 8M fields (15.3 MiB) landed with a
 * ~61 MiB graph; a 0.86 MiB manifest of empty objects built
 * ~18 MiB. Bodies/manifests are now parsed incrementally as chunks
 * arrive (TextDecoder streaming, tokens may straddle chunks) by a
 * bounded state machine, never materialising the document graph:
 * a body's rows stream straight into the flat Float64Array (the
 * retained form), centre is captured, and every other value is
 * skipped under node/depth/key/string caps; a manifest builds its
 * small object under node/depth/string caps. Caps fail closed —
 * the reader is cancelled at the crossing chunk and the cache
 * falls back honestly; nothing is substituted or truncated into
 * fake ephemeris. Row shape is validated as rows arrive (7..16
 * finite numeric fields, strictly increasing epochs, as
 * flattenRows required); missing/<2 rows still returns a null
 * flat exactly as before, while malformed rows/syntax now throw
 * into the loader's existing failure path instead of silently
 * flattening to null. Number tokens convert with Number(), the
 * same correctly-rounded conversion JSON.parse applies, so real
 * files land bit-identical (proven against the JSON.parse path
 * for every real cache file in the deep-local-104 tests). The
 * parser also checks the overall deadline while scanning, so one
 * huge within-cap chunk cannot block past it in a single feed,
 * and the reader yields a turn per MiB fed. */
const MAX_NUMBER_TOKEN=64,MAX_BODY_STRING=4096,MAX_BODY_KEYS=64,
 MAX_SKIP_NODES=4096,MAX_MANIFEST_NODES=8192,MAX_JSON_DEPTH=16;
const NUMBER_RE=/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;
function createEphemerisParser(kind,url,state){
 const isBody=kind==='body',strCap=isBody?MAX_BODY_STRING:MANIFEST_MAX_BYTES;
 let mode='struct',str='',strEsc=false,strUni=0,strUniVal=0,tok='';
 let stack=[],rootDone=false,rootValue,bomSeen=false,anyToken=false;
 let nodes=0,skipNodes=0,topKeys=0,fedChars=0;
 let flat=null,flatCapRows=0,rowCount=0,rowsSeen=false,center,prevEpoch=0;
 const tooLarge=()=>{throw Error('Ephemeris file too large: '+url);};
 const invalid=()=>{throw Error('Ephemeris body invalid: '+url);};
 function countSkip(){if(++skipNodes>MAX_SKIP_NODES)tooLarge();}
 function countNode(){if(++nodes>MAX_MANIFEST_NODES)tooLarge();}
 function assign(frame,value){
  if(frame.c==='[')frame.arr.push(value);
  else if(frame.key==='__proto__')
   Object.defineProperty(frame.obj,'__proto__',
    {value,enumerable:true,writable:true,configurable:true});
  else frame.obj[frame.key]=value;
 }
 function ensureRow(idx){
  if(idx<flatCapRows)return;
  let cap=flatCapRows?flatCapRows*2:1024;
  while(cap<=idx)cap*=2;
  if(cap>MAX_ROWS)cap=MAX_ROWS;
  const next=new Float64Array(cap*7);
  if(flat)next.set(new Float64Array(flat.buffer,0,idx*7));
  flat=next;flatCapRows=cap;
 }
 function completeScalar(value,isNumber){
  if(!stack.length){
   if(isBody)invalid();
   countNode();rootValue=value;rootDone=true;return;
  }
  const f=stack[stack.length-1];
  if(f.c==='{'&&f.st!=='value')invalid();
  if(f.c==='['&&f.st!=='value'&&f.st!=='valueOrEnd')invalid();
  if(isBody){
   if(f.role==='row'){
    if(!isNumber||!Number.isFinite(value))invalid();
    if(++f.fields>MAX_ROW_FIELDS)tooLarge();
    if(f.fields<=7)flat[f.idx*7+f.fields-1]=value;
   }else if(f.role==='rows')invalid();
   else if(f.role==='root'){
    if(f.key==='rows')invalid();
    else if(f.key==='center')center=isNumber&&Number.isFinite(value)?value:undefined; /* deep-local-106: 1e999 centre retained as Infinity */
    else countSkip();
   }else countSkip();
  }else{countNode();assign(f,value);}
  f.st='commaOrEnd';
 }
 function startContainer(c){
  if(rootDone)invalid();
  if(stack.length>=MAX_JSON_DEPTH)tooLarge();
  const frame={c,st:c==='{'?'keyOrEnd':'valueOrEnd',key:null,fields:0,idx:0,
   obj:null,arr:null,role:'skip'};
  if(!stack.length){
   if(isBody){if(c!=='{')invalid();frame.role='root';}
   else{countNode();frame.role='manifest';
    if(c==='{')frame.obj={};else frame.arr=[];}
  }else{
   const f=stack[stack.length-1];
   if(f.c==='{'&&f.st!=='value')invalid();
   if(f.c==='['&&f.st!=='value'&&f.st!=='valueOrEnd')invalid();
   if(isBody){
    if(f.role==='root'&&f.key==='rows'){
     if(c!=='[')invalid();
     /* Duplicate rows key: last wins, as JSON.parse; the earlier
      * flat is dropped before the new one is built. */
     frame.role='rows';rowsSeen=true;flat=null;flatCapRows=0;rowCount=0;prevEpoch=0;
    }else if(f.role==='rows'){
     if(c!=='[')invalid();
     if(rowCount>=MAX_ROWS)tooLarge();
     frame.role='row';frame.idx=rowCount;ensureRow(rowCount);
    }else if(f.role==='row')invalid();
    else{
     if(f.role==='root'&&f.key==='center')center=undefined;
     countSkip();frame.role='skip';
    }
   }else{countNode();frame.role='manifest';
    if(c==='{')frame.obj={};else frame.arr=[];}
  }
  stack.push(frame);
 }
 function endContainer(c){
  const f=stack[stack.length-1];
  if(!f||(c==='}'&&f.c!=='{')||(c===']'&&f.c!=='['))invalid();
  if(f.c==='{'&&f.st!=='keyOrEnd'&&f.st!=='commaOrEnd')invalid();
  if(f.c==='['&&f.st!=='valueOrEnd'&&f.st!=='commaOrEnd')invalid();
  stack.pop();
  if(isBody&&f.role==='row'){
   if(f.fields<7)invalid();
   const epoch=flat[f.idx*7];
   if(f.idx>0&&!(epoch>prevEpoch))invalid();
   prevEpoch=epoch;rowCount++;
  }
  if(!stack.length){
   rootDone=true;
   if(!isBody)rootValue=f.c==='{'?f.obj:f.arr;
   return;
  }
  const p=stack[stack.length-1];
  if(!isBody)assign(p,f.c==='{'?f.obj:f.arr);
  p.st='commaOrEnd';
 }
 function stringToken(s){
  const f=stack[stack.length-1];
  if(!f||f.c!=='{'||(f.st!=='keyOrEnd'&&f.st!=='key')){
   completeScalar(s,false);return;
  }
  if(isBody){
   if(f.role==='root'){if(++topKeys>MAX_BODY_KEYS)tooLarge();}
   else countSkip();
  }else countNode();
  f.key=s;f.st='colon';
 }
 function punct(c){
  const f=stack[stack.length-1];
  if(!f)invalid();
  if(c===':'){if(f.c!=='{'||f.st!=='colon')invalid();f.st='value';}
  else{
   if(f.st!=='commaOrEnd')invalid();
   f.st=f.c==='{'?'key':'value';
  }
 }
 function numberToken(){
  if(!NUMBER_RE.test(tok))invalid();
  const v=Number(tok);tok='';completeScalar(v,true);
 }
 function literalToken(){
  const t=tok;tok='';
  if(t==='true')completeScalar(true,false);
  else if(t==='false')completeScalar(false,false);
  else if(t==='null')completeScalar(null,false);
  else invalid();
 }
 function feed(text){
  let i=0;const n=text.length;let seg=-1;
  const flushSeg=end=>{
   if(seg<0)return;
   const len=end-seg;
   if(mode==='string'){
    if(str.length+len>strCap)tooLarge();
    if(len)str+=text.slice(seg,end);
   }else{
    if(tok.length+len>(mode==='number'?MAX_NUMBER_TOKEN:5))tooLarge();
    if(len)tok+=text.slice(seg,end);
   }
   seg=-1;
  };
  while(i<n){
   if(((fedChars+i)&65535)===0&&(fedChars+i)>0&&state&&state.deadline&&Date.now()>state.deadline){
    state.expired=true;throw Error('Ephemeris fetch timed out: '+url);
   }
   const ch=text[i],code=text.charCodeAt(i);
   if(mode==='string'){
    if(strUni>0){
     const d=code>=48&&code<=57?code-48:code>=97&&code<=102?code-87:
      code>=65&&code<=70?code-55:-1;
     if(d<0)invalid();
     strUniVal=strUniVal*16+d;i++;
     if(--strUni===0){
      if(str.length>=strCap)tooLarge();
      str+=String.fromCharCode(strUniVal);
     }
     continue;
    }
    if(strEsc){
     strEsc=false;i++;
     let rep=null;
     if(ch==='"'||ch==='\\'||ch==='/')rep=ch;
     else if(ch==='b')rep='\b';else if(ch==='f')rep='\f';
     else if(ch==='n')rep='\n';else if(ch==='r')rep='\r';
     else if(ch==='t')rep='\t';
     else if(ch==='u'){strUni=4;strUniVal=0;continue;}
     else invalid();
     if(str.length>=strCap)tooLarge();
     str+=rep;continue;
    }
    if(seg<0)seg=i;
    if(ch==='"'){
     flushSeg(i);i++;mode='struct';const s=str;str='';stringToken(s);continue;
    }
    if(ch==='\\'){flushSeg(i);i++;strEsc=true;continue;}
    if(code<32)invalid();
    if(i-seg>strCap)tooLarge(); /* giant token aborted before slicing it */
    i++;continue;
   }
   if(mode==='number'||mode==='literal'){
    const inTok=mode==='number'
     ?(code>=48&&code<=57)||ch==='.'||ch==='e'||ch==='E'||ch==='+'||ch==='-'
     :code>=97&&code<=122;
    if(inTok){
     if(seg<0)seg=i;
     if(i-seg>(mode==='number'?MAX_NUMBER_TOKEN:5))tooLarge();
     i++;continue;
    }
    flushSeg(i);
    if(mode==='number')numberToken();else literalToken();
    mode='struct';continue; /* delimiter reprocessed as struct */
   }
   if(ch===' '||ch==='\t'||ch==='\n'||ch==='\r'){i++;continue;}
   if(code===0xFEFF&&!anyToken&&!bomSeen){bomSeen=true;i++;continue;}
   if(rootDone)invalid();
   anyToken=true;i++;
   if(ch==='{'||ch==='[')startContainer(ch);
   else if(ch==='}'||ch===']')endContainer(ch);
   else if(ch===','||ch===':')punct(ch);
   else if(ch==='"'){mode='string';str='';strEsc=false;strUni=0;}
   else if(ch==='-'||(code>=48&&code<=57)){mode='number';tok='';seg=i-1;}
   else if(ch==='t'||ch==='f'||ch==='n'){mode='literal';tok='';seg=i-1;}
   else invalid();
  }
  flushSeg(n);
  fedChars+=n;
 }
 function finish(){
  if(mode==='number')numberToken();
  else if(mode==='literal')literalToken();
  else if(mode==='string')invalid();
  mode='struct';
  if(stack.length||!rootDone)invalid();
  if(!isBody)return rootValue;
  return {flat:rowsSeen&&rowCount>=2
    ?(flatCapRows===rowCount?flat:flat.slice(0,rowCount*7)):null,center};
 }
 return {feed,finish};
}
/* json()-only fallback normalisation: the graph already exists
 * (allocated by the platform/mock before we see it — that initial
 * allocation remains unbounded, as deep-local-103 noted), but what
 * is RETAINED is bounded exactly as on the streaming path: bodies
 * keep only the capped flat + numeric centre, manifests must fit
 * the node/depth/string caps or are rejected whole. */
function validateManifestGraph(data,url){
 let nodes=0;const stack=[[data,0]];
 while(stack.length){
  const entry=stack.pop(),v=entry[0],ancestors=entry[1];
  if(++nodes>MAX_MANIFEST_NODES)throw Error('Ephemeris file too large: '+url);
  if(typeof v==='string'&&v.length>MANIFEST_MAX_BYTES)
   throw Error('Ephemeris file too large: '+url);
  if(v&&typeof v==='object'){
   if(ancestors+1>MAX_JSON_DEPTH)throw Error('Ephemeris file too large: '+url);
   if(Array.isArray(v)){
    if(v.length>MAX_MANIFEST_NODES-nodes)
     throw Error('Ephemeris file too large: '+url);
    for(let i=v.length-1;i>=0;i--)stack.push([v[i],ancestors+1]);
   }else{
    const keys=Object.keys(v);
    nodes+=keys.length;
    if(nodes>MAX_MANIFEST_NODES||keys.length>MAX_MANIFEST_NODES)
     throw Error('Ephemeris file too large: '+url);
    for(let i=keys.length-1;i>=0;i--){
     if(keys[i].length>MANIFEST_MAX_BYTES)
      throw Error('Ephemeris file too large: '+url);
     stack.push([v[keys[i]],ancestors+1]);
    }
   }
  }
 }
 return data;
}
function normalizeJsonData(data,kind,url){
 if(kind!=='body')return validateManifestGraph(data,url);
 return {flat:flattenRows(data?data.rows:undefined),
  center:data&&Number.isFinite(data.center)?data.center:undefined}; /* deep-local-106 */
}
async function readBody(r,url,maxBytes,state,kind){
 const body=r.body;
 if(body&&typeof body.getReader==='function'&&typeof TextDecoder!=='undefined'){
  let reader=null;
  try{reader=body.getReader();}catch(e){reader=null;}
  if(reader){
   state.reader=reader;
   try{
    const decoder=new TextDecoder('utf-8');
    const parser=createEphemerisParser(kind,url,state);
    let total=0,chunks=0,sinceYield=0;
    for(;;){
     const res=await reader.read();
     if(state.expired)throw Error('Ephemeris fetch timed out: '+url);
     if(!res||typeof res!=='object')throw Error('Ephemeris body chunk invalid: '+url);
     if(res.done)break;
     if(++chunks>MAX_BODY_CHUNKS)throw Error('Ephemeris file too large: '+url);
     const value=res.value;let chunk=null;
     if(ArrayBuffer.isView(value))chunk=new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
     else if(value instanceof ArrayBuffer)chunk=new Uint8Array(value);
     else throw Error('Ephemeris body chunk invalid: '+url);
     /* An oversize chunk is rejected before decode/parse and never
      * copied; its allocation by the UA itself cannot be bounded
      * from here (no BYOB reader on the target platforms). */
     if(chunk.byteLength>maxBytes-total)throw Error('Ephemeris file too large: '+url);
     total+=chunk.byteLength;
     const text=decoder.decode(chunk,{stream:true});
     if(text)parser.feed(text);
     sinceYield+=chunk.byteLength;
     if(sinceYield>=1048576){
      sinceYield=0;await yieldTurn();
      if(state.expired)throw Error('Ephemeris fetch timed out: '+url);
     }
    }
    const tail=decoder.decode();
    if(tail)parser.feed(tail);
    return parser.finish();
   }catch(e){
    try{const p=reader.cancel();if(p&&typeof p.catch==='function')p.catch(()=>{});}catch(_){}
    throw e;
   }finally{
    state.reader=null;
    try{if(reader.releaseLock)reader.releaseLock();}catch(e){}
   }
  }
 }
 if(typeof r.arrayBuffer==='function'&&typeof TextDecoder!=='undefined'){
  /* No reader: the initial arrayBuffer allocation is the
   * platform's and unbounded (deep-local-103 gap, unchanged);
   * after the size check the bytes are decoded/parsed in slices
   * so no whole-body text or graph is built on top of it. */
  const ab=await r.arrayBuffer();
  if(state.expired)throw Error('Ephemeris fetch timed out: '+url);
  let bytes=null;
  if(ArrayBuffer.isView(ab))bytes=new Uint8Array(ab.buffer,ab.byteOffset,ab.byteLength);
  else if(ab instanceof ArrayBuffer)bytes=new Uint8Array(ab);
  if(!bytes||bytes.byteLength>maxBytes)throw Error('Ephemeris file too large: '+url);
  const decoder=new TextDecoder('utf-8');
  const parser=createEphemerisParser(kind,url,state);
  let sinceYield=0;
  for(let o=0;o<bytes.byteLength;o+=65536){
   const slice=new Uint8Array(bytes.buffer,bytes.byteOffset+o,
    Math.min(65536,bytes.byteLength-o));
   const text=decoder.decode(slice,{stream:true});
   if(text)parser.feed(text);
   sinceYield+=slice.byteLength;
   if(sinceYield>=1048576){
    sinceYield=0;await yieldTurn();
    if(state.expired)throw Error('Ephemeris fetch timed out: '+url);
   }
  }
  const tail=decoder.decode();
  if(tail)parser.feed(tail);
  return parser.finish();
 }
 const data=await r.json();
 if(state.expired)throw Error('Ephemeris fetch timed out: '+url);
 return normalizeJsonData(data,kind,url);
}
async function fetchJson(url,init,maxBytes,kind){
 if(!(maxBytes>0))maxBytes=BODY_MAX_BYTES;
 const ctl=typeof AbortController!=='undefined'?new AbortController():null;
 const state={expired:false,reader:null,deadline:Date.now()+FETCH_TIMEOUT_MS};
 let timer=null;
 const timeout=new Promise((resolve,reject)=>{
  timer=setTimeout(()=>{state.expired=true;try{ctl&&ctl.abort();}catch(e){}
   if(state.reader){try{const p=state.reader.cancel();
    if(p&&typeof p.catch==='function')p.catch(()=>{});}catch(e){}}
   reject(Error('Ephemeris fetch timed out: '+url));},FETCH_TIMEOUT_MS);
 });
 try{
  return await Promise.race([(async()=>{
   const r=await fetch(url,ctl?{...init,signal:ctl.signal}:init);
   if(state.expired){cancelBody(r);throw Error('Ephemeris fetch timed out: '+url);}
   if(!r.ok){cancelBody(r);return {ok:false,data:null};}
   /* Declared size is only an early-out (it may be absent, lying,
    * or the compressed size); the stream count is the real bound. */
   let declared=NaN;
   try{if(r.headers&&typeof r.headers.get==='function')
    declared=Number(r.headers.get('content-length'));}catch(e){}
   if(Number.isFinite(declared)&&declared>maxBytes){
    cancelBody(r);throw Error('Ephemeris file too large: '+url);
   }
   return {ok:true,data:await readBody(r,url,maxBytes,state,kind)};
  })(),timeout]);
 }finally{if(timer!==null&&typeof clearTimeout!=='undefined')clearTimeout(timer);}
}

/* deep-local-102: manifest key/file strings were length-unbounded —
 * a 100k-char file name was fetched as a 100k-char URL and a 100k-char
 * key retained in the cache Map. Real keys/files are tens of chars. */
const fileOk=f=>typeof f==='string'&&f.length>0&&f.length<=256&&!f.includes('..')&&!f.startsWith('/')&&!f.includes('://')&&!f.includes('\\');
const keyOk=k=>typeof k==='string'&&k.length>0&&k.length<=128;
async function loadLegacy(){
 try{
  const r=await fetchJson(base+'manifest.json',undefined,MANIFEST_MAX_BYTES,'manifest');
  if(!r.ok)throw Error('No cached vectors');
  const m=r.data,keys=Object.keys(m).slice(0,256); /* deep-local-98: sequential fetch queue bounded */
  for(let i=0;i<keys.length;i++){
   const key=keys[i];
   try{
    const file=m[key]&&m[key].file;
    if(!keyOk(key)||!fileOk(file))continue; /* deep-local-100 backslash path; 102 length bounds */
    const res=await fetchJson(base+file,undefined,BODY_MAX_BYTES,'body');
    if(res.ok&&res.data&&res.data.flat){
     if(!claimRows(res.data.flat))throw Error('Ephemeris cache too large: '+key);
     data.set(key,res.data.flat);dataGen++;
    }
   }catch(e){
    console.warn('Ephemeris unavailable:',key);
    window.UniverseLoadIssue&&window.UniverseLoadIssue('Ephemeris cache','calculated ephemeris in use');
   }
   if(i+1<keys.length)await yieldTurn();
  }
 }catch(e){
  window.UniverseLoadIssue&&window.UniverseLoadIssue('Ephemeris cache','calculated ephemeris in use');
 }
}

// Independent spacecraft cache, so a partial Voyager update never replaces lunar vectors.
async function loadVoyager(){
 try{
  const r=await fetchJson(base+'voyager-manifest.json',undefined,MANIFEST_MAX_BYTES,'manifest');
  if(!r.ok)throw Error('Voyager cache absent');
  const m=r.data;
  for(const key of ['voyager1','voyager2']){
   /* deep-local-102: per-body failure isolation (as legacy already
    * had) — a null body / fetch timeout for voyager1 used to throw
    * to the outer catch and voyager2 was never attempted. */
   try{
    const meta=m[key];if(!meta||!fileOk(meta.file))continue; /* deep-local-100: voyager file was the one unguarded path */
    const res=await fetchJson(base+meta.file,undefined,BODY_MAX_BYTES,'body');
    if(!res.ok)continue;
    const d=res.data;
    const flat=d&&d.center===10?d.flat:null;
    if(flat&&claimRows(flat)){data.set(key,flat);dataGen++;}
   }catch(e){/* silent per body, as before */}
   if(key==='voyager1')await yieldTurn();
  }
 }catch(e){/* silent, as before: Voyager falls back to its calculated position */}
}

async function loadSpice(){
 let claimed=0; /* deep-local-104: rolled back if the atomic landing fails */
 try{
  const r=await fetchJson('assets/data/spice/manifest.json',{priority:'high'},MANIFEST_MAX_BYTES,'manifest');
  if(!r.ok)throw Error('SPICE dataset unavailable');
  const m=r.data;
  const pairs=[],entries=Object.entries(m.bodies).slice(0,256); /* deep-local-98 */
  for(let i=0;i<entries.length;i++){const [key,meta]=entries[i];
   if(!keyOk(key)||!meta||!fileOk(meta.file))throw Error(key); /* deep-local-100; 102 length bounds */
   const res=await fetchJson('assets/data/spice/'+meta.file,{priority:'high'},BODY_MAX_BYTES,'body');
   if(!res.ok)throw Error(key);
   const flat=res.data?res.data.flat:null;if(!flat)throw Error(key);
   if(!claimRows(flat))throw Error(key);
   claimed+=flat.length/7;
   pairs.push([key,flat]);
   if(i+1<entries.length)await yieldTurn();
  }
  // Atomic: the SPICE map and its source appear only once every body is in.
  for(const [key,rows] of pairs)spiceData.set(key,rows);dataGen++;
  spiceSource=m;
 }catch(e){
  retainedRows-=claimed;
  console.warn('SPICE cache not available; existing ephemeris retained',e&&e.message||e);
  window.UniverseLoadIssue&&window.UniverseLoadIssue('SPICE cache','existing ephemeris retained');
 }
}

/* Idempotent: the first call starts all three caches (SPICE first) and
 * every later call returns the same promise. The promise always resolves
 * — each cache reports its own failure and keeps its fallback — with the
 * final report() snapshot. */
function start(){
 if(startPromise)return startPromise;
 started=true;
 startPromise=(async()=>{
  /* deep-local-88: settled is final-state honesty — set it even
   * if a loader throws outside its own failure path, so report()
   * never claims "still loading" forever. */
  try{await loadSpice();await loadLegacy();await loadVoyager();}
  catch(e){/* deep-local-102: loaders report their own failures;
   * start()'s documented always-resolves contract holds even if a
   * loader throws outside its failure path (pin() drops the promise,
   * so a rejection would be unhandled). */}
  finally{settled=true;}
  return report();
 })();
 return startPromise;
}

// Once a physical flight starts, its coordinate source must not switch
// under the integrator while asynchronous cache downloads finish. The
// snapshot is taken before start() is kicked, so a flight that begins
// before (or without) an entry choice pins the calculated/available
// source for its whole duration, while the caches still load behind it
// for whatever flies next.
let pinned=null;
function pin(){if(!pinned){dataGen++;pinned={spice:new Map(spiceData),legacy:new Map(data),source:spiceSource};}start();return pinnedInfo();}
function release(){if(pinned)dataGen++;pinned=null;}
function pinnedInfo(){return pinned?{spiceBodies:pinned.spice.size,cachedBodies:pinned.legacy.size,source:pinned.source?'SPICE snapshot':'calculated / available cache snapshot'}:null;}

/* Polish17 — UTC clock -> TDB argument. Cache rows are JD TDB, the
 * caller passes UTC ms. This conversion was a fixed +69.184 s (the
 * 2017-2026 TT-UTC), exact only while TAI-UTC = 37 s: at J2000 it
 * overshot by 5 s (Mercury 235 km, the Moon 5 km along-track), in
 * 1980 by 18 s. Now the exact leap-second table (same _LEAP_D as
 * app.js polish16; d = UTC days since J2000 noon at which TAI-UTC
 * becomes 11..37), TT = UTC + 32.184 + (TAI-UTC). Before 1972 the
 * clock reading is taken as UT1 and TT-UT1 = DeltaT follows the
 * Espenak & Meeus polynomials, matching app.js deltaTSec. The
 * millisecond TDB-TT periodic term (±1.7 ms) is ignored. Exported
 * as ttMinusClockSec so tests can pin the two tables together. */
const LEAP_D=[-10045.5,-9861.5,-9496.5,-9131.5,-8766.5,-8400.5,-8035.5,-7670.5,-7305.5,-6758.5,-6393.5,-6028.5,-5297.5,-4383.5,-3652.5,-3287.5,-2740.5,-2375.5,-2010.5,-1461.5,-914.5,-365.5,2191.5,3287.5,4564.5,5659.5,6209.5];
const J2000_MS=Date.UTC(2000,0,1,12);
function ttMinusClockSec(d){
 if(!Number.isFinite(d))return NaN; /* deep-local-98: NaN read as the 2026 offset */
 if(d<-10227.5){const y=2000+(d+0.5)/365.25;let t;
  /* deep-local-100: the pre-1900 polynomial overflowed to Infinity
   * for finite-huge negative d, and jdTdbOf turned that into NaN —
   * which then passed BOTH cache-window comparisons and returned a
   * NaN state instead of null. Non-finite offset reads NaN here
   * and null at the interp gate below. */
  if(y<1900){const u=(y-1820)/100;const out=-20+32*u*u;return Number.isFinite(out)?out:NaN;}
  if(y<1920){t=y-1900;return -2.79+1.494119*t-0.0598939*t*t+0.0061966*t*t*t-0.000197*t*t*t*t;}
  if(y<1941){t=y-1920;return 21.20+0.84493*t-0.076100*t*t+0.0020936*t*t*t;}
  if(y<1961){t=y-1950;return 29.07+0.407*t-t*t/233+t*t*t/2547;}
  t=y-1975;return 45.45+1.067*t-t*t/260-t*t*t/718;}
 let v=10;for(let i=0;i<LEAP_D.length;i++){if(d<LEAP_D[i])break;v=11+i;}
 return 32.184+v;
}
/* Polish18 — interpolation and planet-centre correction.
 *
 * (1) Legacy moon rows are hourly Horizons states. Cubic Hermite
 * between nodes is NOT accurate for the fast inner moons: leave-one-
 * out on the cached rows (predict the middle row from its 2 h-apart
 * neighbours) gives 580 km for Amalthea, 188 km Phobos, 54 km Mimas,
 * 15 km Proteus — scaling to the production 1 h interval, ~36/12/3/
 * 1 km of interpolation error against Horizons truth. A two-body
 * Kepler arc from the left node (parent+moon GM, universal
 * variables) plus a constant-perturbation correction chosen so the
 * arc lands exactly on the right node — p(t) = arc(t) + t^2*(b -
 * arc(dt)), v(t) = arc'(t) + 2t*(b - arc(dt))/dt — cuts the same
 * leave-one-out error to 24/0.9/2.3/0.02 km, and is exact at nodes.
 * It is used only for legacy moons with a plausible bound state
 * (speed within [0.3,1.7]x circular, step <= 2 h); SPICE planets
 * (6 h, midpoint error < 0.08 km), spice-moon and Voyager keep
 * cubic Hermite. GM values are the universe-realism registry's.
 *
 * (2) The SPICE cache targets are system BARYCENTRES for Mars (4),
 * Jupiter (5), Saturn (6), Uranus (7), Neptune (8) and Pluto (9) —
 * DE440s carries no planet-centre states for them — while Mercury/
 * Venus/Earth are centres (199/299/399) and the legacy moon vectors
 * are planet-centre-relative (499/599/699/799/899/999). Drawing the
 * planet at its barycentre and adding centre-relative moons put
 * every such system off by the centre-barycentre offset: Pluto
 * 2,127 km and 24.2 m/s (Charon is 12% of Pluto's mass), Saturn up
 * to 305 km, Jupiter 216 km, Neptune 76 km, Uranus 44 km, Mars
 * < 0.001 km (sampled weekly over the legacy window). get/getState
 * for those six keys now subtract the GM-weighted moon offset,
 * p_centre = p_bary - sum(mu_m p_m)/(mu_p + sum mu_m), same for
 * velocity, so the drawn/physics body is the planet centre Horizons
 * target 499/599/... would give. Inside the legacy window the moon
 * states are the cached vectors; outside it each moon's edge state
 * is propagated on its two-body Kepler arc (polish19; circular
 * rotation before — extrapolation of the offset only, the moons
 * themselves use their own fallbacks in app.js), which
 * keeps the correction continuous across the window edge instead of
 * jumping by up to 2,127 km. Uncached small moons/rings are omitted
 * from the weighting (residual < ~1 km except Saturn's rings, whose
 * centre of mass sits on Saturn by symmetry). If the legacy cache
 * has not loaded, no correction is applied yet. */
const MOON_MU={phobos:[42828.4,0.000711],deimos:[42828.4,0.000098],
 io:[126686534,5959.9],europa:[126686534,3202.7],ganymede:[126686534,9887.8],
 callisto:[126686534,7179.3],amalthea:[126686534,0.139],
 mimas:[37931187,2.503],enceladus:[37931187,7.21037],tethys:[37931187,41.21],
 dione:[37931187,73.11],rhea:[37931187,153.94],titan:[37931187,8978.14],
 iapetus:[37931187,120.5],miranda:[5793939,4.4],ariel:[5793939,90.3],
 umbriel:[5793939,78.2],titania:[5793939,235.3],oberon:[5793939,205.3],
 proteus:[6836529,2.94],triton:[6836529,1427.6],nereid:[6836529,2.07],
 charon:[869.6,105.88]};
const CENTER_SYSTEMS={
 'spice-mars':{mu:42828.4,moons:[['phobos',0.000711],['deimos',0.000098]]},
 'spice-jupiter':{mu:126686534,moons:[['io',5959.9],['europa',3202.7],['ganymede',9887.8],['callisto',7179.3],['amalthea',0.139]]},
 'spice-saturn':{mu:37931187,moons:[['mimas',2.503],['enceladus',7.21037],['tethys',41.21],['dione',73.11],['rhea',153.94],['titan',8978.14],['iapetus',120.5]]},
 'spice-uranus':{mu:5793939,moons:[['miranda',4.4],['ariel',90.3],['umbriel',78.2],['titania',235.3],['oberon',205.3]]},
 'spice-neptune':{mu:6836529,moons:[['proteus',2.94],['triton',1427.6],['nereid',2.07]]},
 'spice-pluto':{mu:869.6,moons:[['charon',105.88]]}};
const rowsFor=key=>pinned?(pinned.spice.get(key)||pinned.legacy.get(key)):(spiceData.get(key)||data.get(key));
const isSpiceKey=key=>pinned?pinned.spice.has(key):spiceData.has(key);
const jdTdbOf=ms=>ms/86400000+ttMinusClockSec((ms-J2000_MS)/86400000)/86400+2440587.5;
/* Universal-variable Kepler arc (Stumpff functions), ecliptic km,
 * km/s. Exported for the leave-one-out interpolation test. */
const stumpffC=z=>z>1e-6?(1-Math.cos(Math.sqrt(z)))/z
  :z<-1e-6?(Math.cosh(Math.sqrt(-z))-1)/(-z):0.5-z/24+z*z/720;
const stumpffS=z=>z>1e-6?(Math.sqrt(z)-Math.sin(Math.sqrt(z)))/Math.pow(Math.sqrt(z),3)
  :z<-1e-6?(Math.sinh(Math.sqrt(-z))-Math.sqrt(-z))/Math.pow(Math.sqrt(-z),3)
  :1/6-z/120+z*z/5040;
/* deep-local-102 allocation: every stage below has an Into form
 * writing into caller/pooled scratch, so a hot getInto/getStateInto
 * call allocates nothing (no state object, no p/v arrays, no row
 * subarray views, no arc objects). The retained-safe get/getState/
 * keplerArc/centerOffset contracts are unchanged: fresh arrays per
 * call, bit-identical arithmetic (same formulas, same order).
 * Pooled scratch is consumed before the next call into this module;
 * memo entries (interp/fullArc/center) likewise reuse one retained
 * state object per key, overwritten on a miss — they are never
 * exposed, every consumer copies out before any nested call. */
const _st={p:[0,0,0],v:[0,0,0]},_moonSt={p:[0,0,0],v:[0,0,0]},
 _off={p:[0,0,0],v:[0,0,0]},_arcPart={p:[0,0,0],v:[0,0,0]},
 _r0=[0,0,0],_v0=[0,0,0],_edgeP=[0,0,0],_edgeV=[0,0,0];
const _vecOk=a=>!!a&&typeof a==='object'&&a.length>=3&&!Object.isFrozen(a);
const _stateOk=o=>!!o&&typeof o==='object'&&_vecOk(o.p)&&_vecOk(o.v)&&o.p!==o.v;
function keplerArcInto(r0,v0,mu,dt,out){
 if(!_stateOk(out)||!r0||!v0||!Number.isFinite(mu)||!Number.isFinite(dt)||
    !Number.isFinite(r0[0])||!Number.isFinite(r0[1])||!Number.isFinite(r0[2])||
    !Number.isFinite(v0[0])||!Number.isFinite(v0[1])||!Number.isFinite(v0[2]))return null; /* deep-local-98; deep-local-100: string/array-like r0 threw on .every */
 const r0n=Math.hypot(r0[0],r0[1],r0[2]);
 if(!(r0n>0)||!(mu>0))return null;
 const v02=v0[0]*v0[0]+v0[1]*v0[1]+v0[2]*v0[2];
 const rv=r0[0]*v0[0]+r0[1]*v0[1]+r0[2]*v0[2];
 const alpha=2/r0n-v02/mu,sq=Math.sqrt(mu);
 let chi=sq*Math.abs(alpha)*dt;
 for(let i=0;i<60;i++){
  const z=alpha*chi*chi,c=stumpffC(z),sf=stumpffS(z);
  const F=(rv/sq)*chi*chi*c+(1-alpha*r0n)*chi*chi*chi*sf+r0n*chi-sq*dt;
  const dF=(rv/sq)*chi*(1-z*sf)+(1-alpha*r0n)*chi*chi*c+r0n;
  if(!(Math.abs(dF)>0))return null;
  const dchi=-F/dF;chi+=dchi;
  if(Math.abs(dchi)<1e-10)break;
 }
 const z=alpha*chi*chi,c=stumpffC(z),sf=stumpffS(z);
 const f=1-chi*chi/r0n*c,g=dt-chi*chi*chi*sf/sq;
 const px=f*r0[0]+g*v0[0],py=f*r0[1]+g*v0[1],pz=f*r0[2]+g*v0[2];
 const rn=Math.hypot(px,py,pz);
 if(!(rn>0)||!Number.isFinite(px)||!Number.isFinite(py)||!Number.isFinite(pz))return null;
 const fd=sq/(rn*r0n)*chi*(z*sf-1),gd=1-chi*chi/rn*c;
 const vx=fd*r0[0]+gd*v0[0],vy=fd*r0[1]+gd*v0[1],vz=fd*r0[2]+gd*v0[2];
 if(!Number.isFinite(vx)||!Number.isFinite(vy)||!Number.isFinite(vz))return null;
 /* deep-local-106: _vecOk only rejects frozen arrays — a caller
  * out with one non-writable index (or throwing setter) threw
  * mid-write, leaving a half-written state. Roll back and read
  * null (calculated fallback) instead. No hot-path allocation:
  * six saved numbers, try only costs on throw. */
 const op0=out.p[0],op1=out.p[1],op2=out.p[2],ov0=out.v[0],ov1=out.v[1],ov2=out.v[2];
 try{
  out.p[0]=px;out.p[1]=py;out.p[2]=pz;out.v[0]=vx;out.v[1]=vy;out.v[2]=vz;
 }catch(e){
  try{out.p[0]=op0;}catch(_){}try{out.p[1]=op1;}catch(_){}try{out.p[2]=op2;}catch(_){}
  try{out.v[0]=ov0;}catch(_){}try{out.v[1]=ov1;}catch(_){}try{out.v[2]=ov2;}catch(_){}
  return null;
 }
 return out;
}
function keplerArc(r0,v0,mu,dt){return keplerArcInto(r0,v0,mu,dt,{p:[0,0,0],v:[0,0,0]});}
/* Interpolated state in ecliptic axes (rows' own frame) into out,
 * or null outside the cache window. No centre correction here. */
function interpEclipticInto(key,ms,out){
 if(typeof key!=='string'||!Number.isFinite(ms)||!_stateOk(out))return null; /* deep-local-98: NaN epoch returned a NaN state, defeating the calculated fallback */
 const memo=interpMemo.get(key);
 if(memo&&memo.ms===ms&&memo.gen===dataGen){
  out.p[0]=memo.st.p[0];out.p[1]=memo.st.p[1];out.p[2]=memo.st.p[2];
  out.v[0]=memo.st.v[0];out.v[1]=memo.st.v[1];out.v[2]=memo.st.v[2];
  return out;
 }
 if(!interpEclipticUncachedInto(key,ms,out))return null;
 /* Store a copy in the per-key retained memo object (allocated
  * once per key, overwritten on miss; bounded as in deep-local-100). */
 let entry=memo;
 if(!entry){
  while(interpMemo.size>=512)interpMemo.delete(interpMemo.keys().next().value);
  entry={ms,gen:dataGen,st:{p:[0,0,0],v:[0,0,0]}};interpMemo.set(key,entry);
 }
 entry.ms=ms;entry.gen=dataGen;
 entry.st.p[0]=out.p[0];entry.st.p[1]=out.p[1];entry.st.p[2]=out.p[2];
 entry.st.v[0]=out.v[0];entry.st.v[1]=out.v[1];entry.st.v[2]=out.v[2];
 return out;
}
function interpEclipticUncachedInto(key,ms,out){
 const rows=rowsFor(key);if(!rows)return null;
 const jd=jdTdbOf(ms),n=rows.length/7;
 if(!Number.isFinite(jd)||jd<rows[0]||jd>rows[(n-1)*7])return null; /* deep-local-100: NaN jd passed both comparisons -> NaN state, defeating the calculated fallback */
 let lo=0,hi=n-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m*7]<=jd)lo=m;else hi=m;}
 const ao=lo*7,bo=hi*7,dt=(rows[bo]-rows[ao])*86400,t=(jd-rows[ao])/(rows[bo]-rows[ao]);
 const mu=Object.prototype.hasOwnProperty.call(MOON_MU,key)?MOON_MU[key]:null;
 if(mu&&!isSpiceKey(key)&&dt<=7200){
  const muTot=mu[0]+mu[1];
  _r0[0]=rows[ao+1];_r0[1]=rows[ao+2];_r0[2]=rows[ao+3];
  _v0[0]=rows[ao+4];_v0[1]=rows[ao+5];_v0[2]=rows[ao+6];
  const rn=Math.hypot(_r0[0],_r0[1],_r0[2]),vn=Math.hypot(_v0[0],_v0[1],_v0[2]);
  const vCirc=Math.sqrt(muTot/rn);
  if(vn>0.3*vCirc&&vn<1.7*vCirc){
   /* Polish24: the full-row arc depends only on the row pair, not
    * on t — cache it per (key, lo, generation) in one retained
    * entry per key; the partial arc solves into pooled scratch. */
   let fa=fullArcMemo.get(key);
   if(!fa){
    while(fullArcMemo.size>=512)fullArcMemo.delete(fullArcMemo.keys().next().value);
    fa={lo:-1,gen:-1,fullOk:false,full:{p:[0,0,0],v:[0,0,0]}};fullArcMemo.set(key,fa);
   }
   if(fa.lo!==lo||fa.gen!==dataGen){
    fa.fullOk=!!keplerArcInto(_r0,_v0,muTot,dt,fa.full);fa.lo=lo;fa.gen=dataGen;
   }
   if(fa.fullOk&&keplerArcInto(_r0,_v0,muTot,t*dt,_arcPart)){
    const tt=t*t,td=2*t/dt;
    const c0=rows[bo+1]-fa.full.p[0],c1=rows[bo+2]-fa.full.p[1],c2=rows[bo+3]-fa.full.p[2];
    out.p[0]=_arcPart.p[0]+tt*c0;out.p[1]=_arcPart.p[1]+tt*c1;out.p[2]=_arcPart.p[2]+tt*c2;
    out.v[0]=_arcPart.v[0]+td*c0;out.v[1]=_arcPart.v[1]+td*c1;out.v[2]=_arcPart.v[2]+td*c2;
    return out;
   }
  }
 }
 const h00=2*t*t*t-3*t*t+1,h10=t*t*t-2*t*t+t,h01=-2*t*t*t+3*t*t,h11=t*t*t-t*t;
 const d00=6*t*t-6*t,d10=3*t*t-4*t+1,d01=-6*t*t+6*t,d11=3*t*t-2*t;
 out.p[0]=h00*rows[ao+1]+h10*dt*rows[ao+4]+h01*rows[bo+1]+h11*dt*rows[bo+4];
 out.p[1]=h00*rows[ao+2]+h10*dt*rows[ao+5]+h01*rows[bo+2]+h11*dt*rows[bo+5];
 out.p[2]=h00*rows[ao+3]+h10*dt*rows[ao+6]+h01*rows[bo+3]+h11*dt*rows[bo+6];
 out.v[0]=(d00*rows[ao+1]+d01*rows[bo+1])/dt+d10*rows[ao+4]+d11*rows[bo+4];
 out.v[1]=(d00*rows[ao+2]+d01*rows[bo+2])/dt+d10*rows[ao+5]+d11*rows[bo+5];
 out.v[2]=(d00*rows[ao+3]+d01*rows[bo+3])/dt+d10*rows[ao+6]+d11*rows[bo+6];
 return out;
}
/* Moon state for the centre correction into out: cached vector
 * inside the legacy window; outside it, a two-body Kepler arc from
 * the edge state (polish19, see history: circular rotation froze
 * the radius and put Nereid 14.4M km off; the arc keeps the
 * eccentric swing). Circular rotation remains the arc-failure
 * fallback, written directly into out with no vec/map churn. */
function moonStateEclipticInto(key,ms,out){
 if(interpEclipticInto(key,ms,out))return out;
 const rows=rowsFor(key),mu=Object.prototype.hasOwnProperty.call(MOON_MU,key)?MOON_MU[key]:null;
 if(!rows||!mu||!_stateOk(out))return null;
 const jd=jdTdbOf(ms);if(!Number.isFinite(jd))return null; /* deep-local-100: NaN jd rotated the edge state by NaN and returned it as a moon state */
 const eo=jd<rows[0]?0:rows.length-7;
 _edgeP[0]=rows[eo+1];_edgeP[1]=rows[eo+2];_edgeP[2]=rows[eo+3];
 _edgeV[0]=rows[eo+4];_edgeV[1]=rows[eo+5];_edgeV[2]=rows[eo+6];
 const muTot=mu[0]+mu[1];
 if(keplerArcInto(_edgeP,_edgeV,muTot,(jd-rows[eo])*86400,out))return out;
 const rn=Math.hypot(_edgeP[0],_edgeP[1],_edgeP[2]),
  v2=_edgeV[0]*_edgeV[0]+_edgeV[1]*_edgeV[1]+_edgeV[2]*_edgeV[2];
 const energy=v2/2-muTot/rn;
 if(!(energy<0))return null;
 const aSemi=-muTot/(2*energy),n=Math.sqrt(muTot/(aSemi*aSemi*aSemi));
 let hx=_edgeP[1]*_edgeV[2]-_edgeP[2]*_edgeV[1],
     hy=_edgeP[2]*_edgeV[0]-_edgeP[0]*_edgeV[2],
     hz=_edgeP[0]*_edgeV[1]-_edgeP[1]*_edgeV[0];
 const hn=Math.hypot(hx,hy,hz);if(!(hn>0))return null;
 hx/=hn;hy/=hn;hz/=hn;
 const ang=n*(jd-rows[eo])*86400,ca=Math.cos(ang),sa=Math.sin(ang),ic=1-ca;
 const rotInto=(x,y,z,dst)=>{
  const cx=hy*z-hz*y,cy=hz*x-hx*z,cz=hx*y-hy*x,dot=hx*x+hy*y+hz*z;
  dst[0]=x*ca+cx*sa+hx*dot*ic;dst[1]=y*ca+cy*sa+hy*dot*ic;dst[2]=z*ca+cz*sa+hz*dot*ic;
 };
 rotInto(_edgeP[0],_edgeP[1],_edgeP[2],out.p);
 rotInto(_edgeV[0],_edgeV[1],_edgeV[2],out.v);
 /* deep-local-102: a huge-but-finite edge state rotated to
  * Inf/NaN and was returned as a moon state. */
 return Number.isFinite(out.p[0])&&Number.isFinite(out.p[1])&&Number.isFinite(out.p[2])&&
  Number.isFinite(out.v[0])&&Number.isFinite(out.v[1])&&Number.isFinite(out.v[2])?out:null;
}
let centerMemo=Object.create(null);
function centerOffsetEclipticInto(key,ms,out){
 const sys=Object.prototype.hasOwnProperty.call(CENTER_SYSTEMS,key)?CENTER_SYSTEMS[key]:null;
 if(!sys||!Number.isFinite(ms)||!_stateOk(out))return null; /* deep-local-98 inherited key */
 const memo=centerMemo[key];
 /* deep-local-100: memo keyed on the pinned BOOLEAN only — after
  * release + cache landing + re-pin, the same ms served the offset
  * from the previous snapshot. dataGen bumps on pin/release/load. */
 if(memo&&memo.ms===ms&&memo.gen===dataGen){
  out.p[0]=memo.off.p[0];out.p[1]=memo.off.p[1];out.p[2]=memo.off.p[2];
  out.v[0]=memo.off.v[0];out.v[1]=memo.off.v[1];out.v[2]=memo.off.v[2];
  return out;
 }
 let sum=0,wp0=0,wp1=0,wp2=0,wv0=0,wv1=0,wv2=0;
 for(const [moon,muM] of sys.moons){
  if(!moonStateEclipticInto(moon,ms,_moonSt))return null; /* legacy cache not loaded: no partial correction */
  sum+=muM;
  wp0+=muM*_moonSt.p[0];wp1+=muM*_moonSt.p[1];wp2+=muM*_moonSt.p[2];
  wv0+=muM*_moonSt.v[0];wv1+=muM*_moonSt.v[1];wv2+=muM*_moonSt.v[2];
 }
 const tot=sys.mu+sum;
 const op0=-wp0/tot,op1=-wp1/tot,op2=-wp2/tot,
       ov0=-wv0/tot,ov1=-wv1/tot,ov2=-wv2/tot;
 /* deep-local-102: overflowed moon states made an Inf/NaN offset
  * that hermite added into a NaN planet state, defeating the
  * calculated fallback. No correction (as when legacy is absent)
  * beats a poisoned one. */
 if(!Number.isFinite(op0)||!Number.isFinite(op1)||!Number.isFinite(op2)||
    !Number.isFinite(ov0)||!Number.isFinite(ov1)||!Number.isFinite(ov2))return null;
 out.p[0]=op0;out.p[1]=op1;out.p[2]=op2;
 out.v[0]=ov0;out.v[1]=ov1;out.v[2]=ov2;
 let entry=memo;
 if(!entry){entry={ms,gen:dataGen,off:{p:[0,0,0],v:[0,0,0]}};centerMemo[key]=entry;}
 entry.ms=ms;entry.gen=dataGen;
 entry.off.p[0]=op0;entry.off.p[1]=op1;entry.off.p[2]=op2;
 entry.off.v[0]=ov0;entry.off.v[1]=ov1;entry.off.v[2]=ov2;
 return out;
}
function hermiteInto(key,ms,posOnly,outP,outV){
 if(!_vecOk(outP)||(!posOnly&&(!_vecOk(outV)||outV===outP)))return null;
 if(!interpEclipticInto(key,ms,_st))return null;
 let sx=_st.p[0],sy=_st.p[1],sz=_st.p[2],
     svx=_st.v[0],svy=_st.v[1],svz=_st.v[2];
 if(Object.prototype.hasOwnProperty.call(CENTER_SYSTEMS,key)&&isSpiceKey(key)){
  if(centerOffsetEclipticInto(key,ms,_off)){
   sx=_st.p[0]+_off.p[0];sy=_st.p[1]+_off.p[1];sz=_st.p[2]+_off.p[2];
   if(!posOnly){svx=_st.v[0]+_off.v[0];svy=_st.v[1]+_off.v[1];svz=_st.v[2]+_off.v[2];}
  }
 }
 /* deep-local-102: finite-but-huge rows interpolated to Inf/NaN
  * and were returned as a state, defeating the calculated
  * fallback. Position is always gated; velocity only when asked
  * (get() must not fail on a velocity-only overflow). Out arrays
  * are untouched on null. */
 if(!Number.isFinite(sx)||!Number.isFinite(sy)||!Number.isFinite(sz))return null;
 if(!posOnly&&(!Number.isFinite(svx)||!Number.isFinite(svy)||!Number.isFinite(svz)))return null;
 /* deep-local-106: non-writable/throwing caller out indices
  * threw mid-write (see keplerArcInto); roll back so the
  * out-untouched-on-null contract above still holds. */
 const op0=outP[0],op1=outP[1],op2=outP[2];
 const ov0=posOnly?0:outV[0],ov1=posOnly?0:outV[1],ov2=posOnly?0:outV[2];
 try{
  outP[0]=sx;outP[1]=sz;outP[2]=-sy;
  if(!posOnly){outV[0]=svx;outV[1]=svz;outV[2]=-svy;}
 }catch(e){
  try{outP[0]=op0;}catch(_){}try{outP[1]=op1;}catch(_){}try{outP[2]=op2;}catch(_){}
  if(!posOnly){try{outV[0]=ov0;}catch(_){}try{outV[1]=ov1;}catch(_){}try{outV[2]=ov2;}catch(_){}}
  return null;
 }
 return outP;
}
/* Centre-barycentre offset actually applied for a SPICE key, scene
 * axes km, into out — or null (not a barycentre system / legacy
 * not loaded). centerOffset is the fresh-array form. */
function centerOffsetInto(key,ms,out){
 if(!_vecOk(out)||!Object.prototype.hasOwnProperty.call(CENTER_SYSTEMS,key)||!isSpiceKey(key))return null;
 if(!centerOffsetEclipticInto(key,ms,_off))return null;
 const o0=out[0],o1=out[1],o2=out[2]; /* deep-local-106 write guard */
 try{out[0]=_off.p[0];out[1]=_off.p[2];out[2]=-_off.p[1];}
 catch(e){try{out[0]=o0;}catch(_){}try{out[1]=o1;}catch(_){}try{out[2]=o2;}catch(_){}return null;}
 return out;
}
function centerOffset(key,ms){return centerOffsetInto(key,ms,[0,0,0]);}
/* Position (km, scene axes) into out, or null when the cache has
 * no row for the epoch (caller uses its calculated fallback).
 * get is the fresh retained-safe form. */
function getInto(key,ms,out){return hermiteInto(key,ms,true,out,null);}
function get(key,ms){return getInto(key,ms,[0,0,0]);}
/* Position + velocity into out {p,v}, or null as above.
 * getState is the fresh retained-safe form. */
function getStateInto(key,ms,out){
 if(!_stateOk(out))return null;
 return hermiteInto(key,ms,false,out.p,out.v)?out:null;
}
function getState(key,ms){
 const out={p:[0,0,0],v:[0,0,0]};
 return getStateInto(key,ms,out);
}

const loaded=()=>[...data.keys()].filter(k=>!/^voyager[12]$/.test(k)).length;
const voyagerLoaded=()=>[...data.keys()].filter(k=>/^voyager[12]$/.test(k)).length;
function report(){
 return {started,settled,legacyBodies:loaded(),voyagerBodies:voyagerLoaded(),
  spiceBodies:spiceData.size,
  source:spiceSource?'SPICE':'calculated / available cache',
  pinned:!!pinned};
}
window.UniverseEphemeris={get,getInto,getState,getStateInto,pin,release,pinnedInfo,start,flattenRows,residentBytes:()=>{let n=0;for(const v of data.values())n+=v.byteLength;for(const v of spiceData.values())n+=v.byteLength;return n;},started:()=>started,report,ttMinusClockSec,centerOffset,centerOffsetInto,keplerArc,keplerArcInto,
 loaded,voyagerLoaded,spiceLoaded:()=>spiceData.size,spiceSource:()=>spiceSource};
})();
