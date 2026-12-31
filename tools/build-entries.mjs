/* Separate entry files. deep-local-50: manifest-driven DOM
 * exclusion (balanced, fails loud), own PWA manifest, assertions
 * forbidden scripts/DOM absent. deep-local-53: each world gets its
 * own generated app/style files (simulation-app.js/.css,
 * observation-app.js/.css): CSS rules for DOM absent from that
 * world are stripped; app bundle bakes the entry lock. Shared core
 * extraction from app.js remains staged, honestly not complete. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shell = readFileSync(join(root, 'tools/shell.html'), 'utf8') /* deep-local-52 Stage E: index picker-only, shell template worlds */;
/* deep-local-101 separation audit: every builder regex below assumes
 * canonical shell markup (lowercase tags, double-quoted
 * src/href/id/class/data-mode, no duplicate attributes). A
 * single-quoted or uppercase <script src='universe-observation.js'>
 * or <header class='top'> matched none of the classification,
 * removal or leak assertions and shipped to both worlds silently.
 * The shell is a hand-maintained template in canonical form; any
 * other spelling must fail loud here for review, never leak. */
{
  const stripped = shell.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/g, '$1$2')
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/g, '$1$2');
  for (const m of stripped.matchAll(/<\/?([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
    const tag = m[1];
    if (tag !== tag.toLowerCase())
      throw new Error(`shell: non-canonical uppercase tag <${tag}> — builder classification/removal regexes are lowercase; refusing to ship it unclassified`);
    if (m[0].startsWith('</')) continue;
    const seen = new Set();
    for (const a of m[2].matchAll(/([^\s=/>]+)(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)) {
      const name = a[1];
      if (seen.has(name)) throw new Error(`shell: duplicate attribute ${name} on <${tag}> — browser and builder would read different values`);
      seen.add(name);
      if (['src', 'href', 'id', 'class', 'data-mode'].includes(name.toLowerCase())
          && (name !== name.toLowerCase() || !a[2] || !a[2].startsWith('="')))
        throw new Error(`shell: non-canonical ${name} attribute on <${tag}> — separation attributes must be lowercase name="value" or classification/removal cannot see them`);
    }
  }
  const ids = [...shell.matchAll(/\bid="([\w-]+)"/g)].map(m => m[1]);
  if (new Set(ids).size !== ids.length)
    throw new Error('shell: duplicate DOM id — removal removes the first copy only, the other would ship to both worlds');
  for (const bad of ['simulation-app.js', 'observation-app.js', 'simulation.css', 'observation.css'])
    if (shell.includes(bad)) throw new Error(`shell template world-file leak: ${bad} — worlds are generated, the shell names only style.css/app.js`);
  if ((shell.match(/href="style\.css/g) || []).length !== 2 || (shell.match(/href="app\.js/g) || []).length !== 1)
    throw new Error('shell: expected exactly preload+stylesheet href="style.css and preload href="app.js — a renamed shared stylesheet/app would ship unfiltered to both worlds');
  if ((shell.match(/<header class="top">/g) || []).length !== 1)
    throw new Error('shell: expected exactly one observatory <header class="top"> to strip from Simulation');
  if (!shell.includes('data-mode="launch"'))
    throw new Error('shell: data-mode="launch" button missing — Observation strip cannot be verified');
}
/* Balanced element removal (deep-local-101): quoted attribute values
 * may contain '>', and comments / script / style bodies inside the
 * excluded element may contain its closing tag as text — the old
 * [^>]* tokeniser truncated removal there, leaving the rest of the
 * wrong world's DOM in the page while the id assertion passed
 * (proven: <!-- </div> --> inside #travelOv left #travelShade in
 * simulation.html). Skip comments and script/style bodies, and
 * tokenise tags quote-aware. */
function removeBalanced(page, open, mode, label, eatNewline = false) {
  const tag = open[1]; let depth = 1;
  const tok = new RegExp(`<!--|</?${tag}\\b(?:[^>"']|"[^"]*"|'[^']*')*>|<(?:script|style)\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi');
  tok.lastIndex = open.index + open[0].length;
  let t; while ((t = tok.exec(page))) {
    const s = t[0];
    if (s === '<!--') {
      const end = page.indexOf('-->', tok.lastIndex);
      if (end < 0) throw new Error(`${mode}: unterminated comment inside ${label}`);
      tok.lastIndex = end + 3; continue;
    }
    const raw = /^<(script|style)\b/i.exec(s);
    if (raw && !s.endsWith('/>')) {
      const end = page.toLowerCase().indexOf('</' + raw[1].toLowerCase(), tok.lastIndex);
      if (end < 0) throw new Error(`${mode}: unterminated <${raw[1]}> inside ${label}`);
      const gt = page.indexOf('>', end);
      if (gt < 0) throw new Error(`${mode}: unterminated </${raw[1]}> inside ${label}`);
      tok.lastIndex = gt + 1; continue;
    }
    if (s.startsWith('</')) {
      if (--depth === 0) {
        let after = t.index + s.length;
        if (eatNewline && page[after] === '\n') after++;
        return page.slice(0, open.index) + page.slice(after);
      }
    } else if (!s.endsWith('/>')) depth++;
  }
  throw new Error(`${mode}: unbalanced ${label}`);
}
function removeById(page, id, mode) {
  const open = new RegExp(`<([a-zA-Z][\\w-]*)\\b(?:[^>"']|"[^"]*"|'[^']*')*?\\bid="${id}"(?:[^>"']|"[^"]*"|'[^']*')*>`);
  const m = open.exec(page);
  if (!m) throw new Error(`${mode}: DOM id ${id} not found`);
  return removeBalanced(page, m, mode, id);
}

const shellIds=new Set([...shell.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]));
const shellClasses=new Set([...shell.matchAll(/\bclass="([^"]*)"/g)].flatMap(m=>m[1].split(/\s+/).filter(Boolean)));
function filterCss(css,page,corpus='',mode=''){
 const pageIds=new Set([...page.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]));
 const pageClasses=new Set([...page.matchAll(/\bclass="([^"]*)"/g)].flatMap(m=>m[1].split(/\s+/).filter(Boolean)));
 /* CSS separation audit (post deep-local-84): the old evidence was
  * any token-boundary occurrence in the world corpus, so common-word
  * observatory classes (.top/.side/.info/.controls/.modes/.hint/
  * .legend/.motion/.item) survived in simulation.css merely because
  * those words occur as variables/comments in the Simulation bundle
  * and its scripts — ~17 KB of Observation chrome CSS shipped to
  * Simulation although every such element is removed from its DOM.
  * Evidence is now structural: this world's page DOM, plus dynamic
  * creation/application in its bundle/included scripts (class=/id=
  * attribute strings, className, classList, .id=, setAttribute,
  * cls: bubble definitions), plus concat prefixes ('entry-'+kind,
  * 'launch-cam-'+view). Creation-helper arguments (mkBtn/hideable
  * in universe-ui-ux.js: panel-hide-btn, orbit-hidden…) are weak
  * evidence only for names the shell never carried; a shell
  * id/class removed from this world's page needs structural
  * evidence, never a mere mention. Concat ids
  * audited before: 'searchOpt'+n, id+'View', 'physicalSite'+key —
  * prefix evidence covers the first/third; *View has no CSS rule. */
 const dynIds=new Set(),dynClasses=new Set(),exact=new Set(),prefixes=new Set();
 const addClasses=s=>{for(const t of String(s).split(/\s+/))if(t)dynClasses.add(t);};
 if(corpus){
  for(const m of corpus.matchAll(/\bclass=\\?"([^"]*)"/g))for(const t of m[1].match(/[A-Za-z][\w-]*/g)||[])dynClasses.add(t);
  for(const m of corpus.matchAll(/\bclass='([^']*)'/g))for(const t of m[1].match(/[A-Za-z][\w-]*/g)||[])dynClasses.add(t);
  for(const m of corpus.matchAll(/\bid=\\?"([\w-]+)"/g))dynIds.add(m[1]);
  for(const m of corpus.matchAll(/\bid='([\w-]+)'/g))dynIds.add(m[1]);
  for(const m of corpus.matchAll(/className\s*\+?=\s*'([^']*)'/g))addClasses(m[1]);
  for(const m of corpus.matchAll(/className\s*\+?=\s*"([^"]*)"/g))addClasses(m[1]);
  for(const m of corpus.matchAll(/className\s*\+?=\s*`([^`]*)`/g))for(const t of m[1].match(/[A-Za-z][\w-]*/g)||[])dynClasses.add(t);
  /* add/toggle/replace create the class state; remove/contains only
   * mention it (launching/launch-hud-open are removed/checked in
   * shared Observation code but only ever added in Simulation). */
  for(const m of corpus.matchAll(/classList\.(?:add|toggle|replace)(?:\?\.)?\(([^)]*)\)/g)) /* add?.('mission-orbit') */
   for(const q of m[1].matchAll(/'([^']*)'|"([^"]*)"/g))addClasses(q[1]??q[2]);
  for(const m of corpus.matchAll(/\.id\s*=\s*'([\w-]+)'/g))dynIds.add(m[1]);
  for(const m of corpus.matchAll(/\.id\s*=\s*"([\w-]+)"/g))dynIds.add(m[1]);
  for(const m of corpus.matchAll(/setAttribute\(\s*'(class|id)'\s*,\s*'([^']*)'/g))
   if(m[1]==='class')addClasses(m[2]);else dynIds.add(m[2]);
  for(const m of corpus.matchAll(/\bcls\s*:\s*'([\w-]+)'/g))dynClasses.add(m[1]);
  /* Weak evidence, narrowed: string arguments of the audited
   * dynamic-creation helpers in universe-ui-ux.js (mkBtn(id,cls,…),
   * hideable(panel,hide,show,bodyCls,…)). A bare exact literal
   * elsewhere is not evidence — getElementById('launchAssetGate')
   * in Observation kept launch-gate CSS there, and
   * createElement('label') kept .label CSS in Simulation. */
  for(const m of corpus.matchAll(/\b(?:mkBtn|hideable)\(([^)]*)\)/g))
   for(const q of m[1].matchAll(/'([A-Za-z][\w-]*)'|"([A-Za-z][\w-]*)"/g))exact.add(q[1]??q[2]);
  for(const m of corpus.matchAll(/'([\w-]*-)'\s*\+/g))if(m[1].length>=3)prefixes.add(m[1]);
  for(const m of corpus.matchAll(/"([\w-]*-)"\s*\+/g))if(m[1].length>=3)prefixes.add(m[1]);
 }
 const prefixed=n=>[...prefixes].some(p=>n.startsWith(p));
 const absent=id=>!(pageIds.has(id)||dynIds.has(id)||prefixed(id)||(!shellIds.has(id)&&exact.has(id)));
 /* The entry body class is world-locked: choose() refuses any kind
  * other than the baked entry lock, so 'entry-'+kind can only ever
  * produce this world's class — prefix evidence must not keep the
  * other world's entry rules (body.entry-simulation{display:none}
  * chrome-hiding rules shipped in Observation, and vice versa). */
 const absentClass=c=>(mode&&c==='entry-'+(mode==='simulation'?'observation':'simulation'))
  ||!(pageClasses.has(c)||dynClasses.has(c)||prefixed(c)||(!shellClasses.has(c)&&exact.has(c)));
 /* Split a selector list on top-level commas only (commas inside
  * :not()/:has()/attribute selectors are not list separators), and
  * ignore attribute-selector contents (a[href$=".jpg"] is not class
  * jpg) and :not(...) contents (a rule applies precisely when that
  * class/id is absent, so it must never cause stripping). :has(...)
  * contents do require presence and stay in the test. */
 function splitParts(sel){
  const parts=[];let depth=0,start=0;
  for(let i=0;i<sel.length;i++){
   const ch=sel[i];
   if(ch==='('||ch==='[')depth++;
   else if(ch===')'||ch===']')depth--;
   else if(ch===','&&depth===0){parts.push(sel.slice(start,i));start=i+1;}
  }
  parts.push(sel.slice(start));
  return parts.map(x=>x.trim()).filter(Boolean);
 }
 function selectorAbsent(part){
  /* deep-local-101: [id="travelOv"]/[class~="top"] name the absent
   * element just as surely as #travelOv/.top — stripping attribute
   * selectors unread kept wrong-world rules in both sheets. Exact
   * (=) and token (~=) id/class selectors are decidable; substring
   * operators (*= ^= $= |=) stay kept, honestly undecided here. */
  for(const m of part.matchAll(/\[\s*(id|class)\s*(~=|=)\s*(?:"([^"]*)"|'([^']*)'|([\w-]+))\s*(?:[isIS])?\]/g)){
   const val=m[3]??m[4]??m[5];
   if(m[1]==='id'){if(absent(val))return true;}
   else if(val.split(/\s+/).filter(Boolean).some(t=>absentClass(t)))return true;
  }
  const clean=part.replace(/\[[^\]]*\]/g,'').replace(/:not\([^)]*\)/g,'');
  return [...clean.matchAll(/#([A-Za-z][\w-]*)/g)].some(m=>absent(m[1]))
      || [...clean.matchAll(/\.([A-Za-z][\w-]*)/g)].some(m=>absentClass(m[1]));
 }
 function walk(text){
  let out='',i=0;
  while(i<text.length){
   const open=text.indexOf('{',i); if(open<0){out+=text.slice(i);break;}
   let depth=1,j=open+1;
   while(j<text.length&&depth){if(text[j]==='{')depth++;else if(text[j]==='}')depth--;j++;}
   let prelude=text.slice(i,open);const body=text.slice(open+1,j-1);
   /* deep-local-101: statement at-rules (@import/@charset …;) merge
    * into the next rule's prelude. @import loads a stylesheet this
    * filter never sees — wrong-world CSS by reference — so it fails
    * loud; other statements (@charset) pass through alone instead
    * of dragging the following rule past the filter unexamined. */
   let stmt;
   while((stmt=/^\s*(@[\w-]+[^;{]*;)/.exec(prelude))){
    if(/^@import\b/.test(stmt[1]))
     throw new Error('style.css: @import is an unclassified stylesheet load — inline it for per-world filtering or register it; refusing to ship it to both worlds');
    out+=stmt[1];prelude=prelude.slice(stmt[0].length);
   }
   const sel=prelude.trim();
   if(sel.startsWith('@')){
    /* Grouping rules (@media/@supports/@layer/@container/@scope and
     * any future one) contain selectors and must recurse — the old
     * keep-whole branch shipped @layer{#travelOv{…}} into
     * simulation.css. @keyframes (pruned below by animation refs)
     * and declaration-only at-rules (@font-face/@page) stay whole.
     * @scope/@supports preludes name a root selector: if that root
     * is absent from this world the whole block is wrong-world. */
    if(/^@keyframes\b/.test(sel)||!body.includes('{'))out+=prelude+'{'+body+'}';
    else if(/^@(scope|supports)\b/.test(sel)&&selectorAbsent(sel.replace(/^@\w+/,'').replace(/:not\([^)]*\)/g,''))){/* root absent: drop */}
    else{const inner=walk(body);if(inner.trim())out+=prelude+'{'+inner+'}';}
   }
   else{
    const parts=splitParts(sel);
    const keep=parts.filter(part=>!selectorAbsent(part));
    if(keep.length)out+=(keep.length===parts.length?prelude:keep.join(','))+'{'+body+'}';
   }
   i=j;
  }
  return out;
 }
 const noComments=css.replace(/\/\*[\s\S]*?\*\//g,'');
 if(/@import\b/.test(noComments))
  throw new Error('style.css: @import is an unclassified stylesheet load — inline it for per-world filtering or register it; refusing to ship it to both worlds');
 let out=walk(noComments);
 /* @keyframes for the other world (launch gate/cue/ignite in
  * Observation) were kept unconditionally. No script references an
  * animation name (audited: animation names occur only in style.css),
  * so a keyframes block lives only if a kept rule animates with it. */
 const animRefs=new Set();
 for(const m of out.matchAll(/animation(?:-name)?\s*:\s*([^;}]+)/g))
  for(const t of m[1].match(/[A-Za-z][\w-]*/g)||[])animRefs.add(t);
 out=out.replace(/@keyframes\s+([\w-]+)\{(?:[^{}]|\{[^{}]*\})*\}/g,
  (whole,name)=>animRefs.has(name)?whole:'');
 return out;
}
const sharedCss=readFileSync(join(root,'style.css'),'utf8');
const sharedApp=readFileSync(join(root,'app.js'),'utf8');

/* deep-local-54 marker tranche: true code split. app.js blocks marked
 * /*@world:<mode> stub="..."* / ... /*@/world* / ship only in that
 * world's bundle; the other world gets the stub (same names, inert).
 * Fail loud on unbalanced/nested/unknown markers or missing stub. */
function filterApp(src,mode){
 const openRe=/\/\*@world:(simulation|observation) stub="([^"]*)"[^*]*\*\//g;
 let out='',last=0,m,count=0;
 while((m=openRe.exec(src))){
  const world=m[1],stub=m[2],bodyStart=openRe.lastIndex;
  const close=src.indexOf('/*@/world*/',bodyStart);
  if(close<0)throw new Error('unbalanced @world:'+world+' marker');
  const body=src.slice(bodyStart,close);
  if(body.includes('@world:'))throw new Error('nested @world marker in '+world+' block');
  if(!stub)throw new Error('@world:'+world+' block missing stub');
  out+=src.slice(last,m.index);
  out+=world===mode?body:('/* deep-local-54: '+world+'-only block stripped from '+mode+' bundle; stub keeps names inert */\n'+stub+'\n');
  last=close+'/*@/world*/'.length;openRe.lastIndex=last;count++;
 }
 out+=src.slice(last);
 if(out.includes('@world:')||out.includes('@/world'))throw new Error('leftover @world marker for '+mode);
 if(count===0)throw new Error('no @world markers found in app.js');
 return out;
}

/* deep-local-162 cold-entry bytes: Simulation margin was 283 B.
 * The generated world bundles shipped every app.js comment
 * (~262 KB in Simulation alone) although app.js source keeps them
 * for readers. Strip comments from the GENERATED bundle only:
 * token-aware (strings, template literals with nested ${},
 * regex-vs-division by previous significant token), line numbers
 * preserved exactly (block comments become their newline count,
 * so ASI and recorder stack lines are unchanged), /*! and
 * @license/@preserve comments kept. The stripped bundle must
 * parse (vm.Script) and be a fixed point of the stripper before
 * anything is written; a tokenizer fault fails the build loud
 * instead of shipping a corrupted bundle. No code, quality or
 * behaviour change: comments only. */
function stripComments(src, mode) {
  let out = '', i = 0;
  const n = src.length, stack = [];
  let lastSig = '', prevSig = '', lastWord = '';
  const REGEX_AFTER_WORD = ['return', 'typeof', 'case', 'delete', 'void',
    'in', 'of', 'instanceof', 'new', 'do', 'else', 'yield', 'await', 'throw'];
  const regexAllowed = () => {
    if (!lastSig) return true;
    if (lastSig === 'id') return REGEX_AFTER_WORD.includes(lastWord);
    if (['num', 'str', 'regex', 'tpl', ')', ']', '}'].includes(lastSig))
      return false;
    if ((lastSig === '+' && prevSig === '+') ||
        (lastSig === '-' && prevSig === '-')) return false; /* a++ / b */
    return true;
  };
  const sig = s => { prevSig = lastSig; lastSig = s; lastWord = ''; };
  while (i < n) {
    const c = src[i], d = src[i + 1] || '';
    const top = stack[stack.length - 1];
    if (top && top.type === 'template') {
      if (c === '\\') { out += c + d; i += 2; continue; }
      if (c === '`') { out += c; i++; stack.pop(); sig('tpl'); continue; }
      if (c === '$' && d === '{') {
        out += '${'; i += 2; stack.push({ type: 'expr', depth: 1 });
        sig('{'); continue;
      }
      out += c; i++; continue;
    }
    if (c === '/' && d === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue; /* the newline itself is emitted next pass */
    }
    if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new Error(mode + ': unterminated block comment in app bundle');
      const body = src.slice(i, end + 2);
      if (body.startsWith('/*!') || /@license|@preserve/.test(body)) out += body;
      else {
        const nl = (body.match(/\n/g) || []).length;
        out += nl ? '\n'.repeat(nl) : ' ';
      }
      i = end + 2; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') j += 2;
        else if (src[j] === c) { j++; break; }
        else if (src[j] === '\n') break;
        else j++;
      }
      out += src.slice(i, j); i = j; sig('str'); continue;
    }
    if (c === '`') { out += c; i++; stack.push({ type: 'template' }); continue; }
    if (c === '/' && regexAllowed()) {
      let j = i + 1, inClass = false, ok = false;
      while (j < n) {
        const ch = src[j];
        if (ch === '\\') { j += 2; continue; }
        if (ch === '\n') break;
        if (ch === '[') inClass = true;
        else if (ch === ']') inClass = false;
        else if (ch === '/' && !inClass) { ok = true; j++; break; }
        j++;
      }
      if (ok) {
        while (j < n && /[a-z]/i.test(src[j])) j++;
        out += src.slice(i, j); i = j; sig('regex'); continue;
      }
      /* not a regex after all: fall through as division */
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[\w$]/.test(src[j])) j++;
      lastWord = src.slice(i, j);
      out += lastWord; i = j; prevSig = lastSig; lastSig = 'id'; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(d))) {
      let j = i;
      while (j < n && /[\w.]/.test(src[j])) j++;
      out += src.slice(i, j); i = j; sig('num'); continue;
    }
    if (top && top.type === 'expr') {
      if (c === '{') top.depth++;
      else if (c === '}' && --top.depth === 0) {
        stack.pop(); out += c; i++; sig('}'); continue;
      }
    }
    out += c; i++;
    if (!/\s/.test(c)) sig(c);
  }
  if (stack.length) throw new Error(mode + ': unterminated template literal in app bundle');
  return out;
}
function strippedBundle(worldApp, mode) {
  const stripped = stripComments(worldApp, mode).replace(/[ \t]+\n/g,'\n'); /*179 cold trim, line count kept*/
  if (stripComments(stripped, mode) !== stripped)
    throw new Error(mode + ': comment strip is not a fixed point — tokenizer fault, refusing to ship');
  const lines = s => (s.match(/\n/g) || []).length;
  if (lines(stripped) !== lines(worldApp))
    throw new Error(mode + ': comment strip changed line count — recorder lines would shift');
  try { new Script(stripped, { filename: mode + '-app.js' }); }
  catch (e) { throw new Error(mode + ': stripped bundle does not parse: ' + e.message); }
  return stripped;
}

for (const bad of ['entryPicker','entryHeroCanvas','picker.js','picker.css']) if (shell.includes(bad)) throw new Error('shell template picker leak: '+bad); /* Stage E */

/* deep-local-88 script classification, fail loud. Every shell script
 * must be classified exactly one way before any page is written:
 * simulation-only (excluded by observation), observation-only
 * (excluded by simulation), neither (excluded by both), or shared
 * (listed in SHARED_SCRIPTS below). Before this, a script added to
 * the shell and to neither manifest silently shipped to BOTH worlds.
 * includeScripts is honoured as a world-only pin: the script must
 * exist in the shell, must not be excluded by its own world, must
 * be excluded by the other world, and must survive into the page
 * (asserted in the loop below). It was previously ignored entirely. */
/* deep-local-158 explicit allowed-shared list: these scripts, and
 * only these, ship in both worlds. Each entry names why it is
 * shared. Simulation flight physics/guidance/vehicle code and
 * Observation chrome/travel code are never shared; the physics
 * catalogue (universe-physics.js bodies/gravity constants) and
 * observer reference are shared data, while the flight solver
 * entry points are asserted absent from Observation below. */
const SHARED_SCRIPT_REASONS = {
  'universe-build.js': 'build stamp',
  'lib/three.min.js': 'renderer library',
  'lib/astronomy.browser.min.js': 'ephemeris library',
  'universe-flight-recorder.js': 'diagnostics recorder',
  'universe-scale.js': 'coordinate scale definitions',
  'universe-physics.js': 'body catalogue + gravity constants (flight solver asserted out of Observation)',
  'universe-sim.js': 'orbital catalogue maths for observer/travel',
  'universe-lod.js': 'distance LOD bands',
  'universe-state.js': 'clock/state store',
  'universe-runtime.js': 'texture/runtime budgets',
  'universe-anticipate.js': 'resilience watchdog core (flight side is simulation-only)',
  'universe-env.js': 'environment rendering core',
  'universe-ephemeris.js': 'body positions',
  'universe-regional-tiles.js': 'terrain tile streaming',
  'universe-terrain.js': 'terrain data',
  'universe-earth-tiles.js': 'Earth tile streaming',
  'universe-physical-atmosphere.js': 'atmosphere rendering',
  'universe-surface-passes.js': 'surface render passes',
  'universe-orbital-env.js': 'orbital environment',
  'universe-realism.js': 'body registry / angular sizes',
  'universe-observer.js': 'observer reference frame',
  'renderer-bootstrap.js': 'entry-lock bundle loader',
};
const SHARED_SCRIPTS = [
  'universe-build.js',
  'lib/three.min.js',
  'lib/astronomy.browser.min.js',
  'universe-flight-recorder.js',
  'universe-scale.js',
  'universe-physics.js',
  'universe-sim.js',
  'universe-lod.js',
  'universe-state.js',
  'universe-runtime.js',
  'universe-anticipate.js',
  'universe-env.js',
  'universe-ephemeris.js',
  'universe-regional-tiles.js',
  'universe-terrain.js',
  'universe-earth-tiles.js',
  'universe-physical-atmosphere.js',
  'universe-surface-passes.js',
  'universe-orbital-env.js',
  'universe-realism.js',
  'universe-observer.js',
  'renderer-bootstrap.js',
];
/* Separation audit (post deep-local-94): classification covered only
 * shell <script src> tags. Scripts loaded dynamically at runtime —
 * lazy universe-audio.js / universe-return-preview.js, every Worker
 * (flight/fluid/scenery/terrain), and the per-world app bundle the
 * bootstrap appends — were classified nowhere: a dynamic load added
 * to shared code would ship to both worlds silently, and a worker
 * could importScripts a script its world excludes. DYNAMIC_SCRIPTS
 * pins each dynamic target to the worlds allowed to load it; the
 * pre-pass below scans each world's actual corpus (shell + filtered
 * bundle + included scripts) for dynamic-load literals and fails
 * loud on anything unclassified or loaded by the wrong world,
 * before any page is written. */
const DYNAMIC_SCRIPTS = {
  'universe-audio.js': ['simulation'],
  'universe-return-preview.js': ['simulation'],
  'universe-flight-worker.js': ['simulation'],
  'universe-planner-worker.js': ['simulation'], /* root292 Moon planner: guidance is simulation-only */
  'universe-fluid-worker.js': ['simulation'],
  'universe-scenery-lod-worker.mjs': ['simulation'],
  'universe-terrain-worker.js': ['simulation', 'observation'],
  'simulation-app.js': ['simulation'],
  'observation-app.js': ['observation'],
};
const manifests = {};
for (const mode of ['simulation', 'observation'])
  manifests[mode] = JSON.parse(readFileSync(join(root, mode, 'manifest.json'), 'utf8'));
const shellScripts = [...shell.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1].split('?')[0]);
if (new Set(shellScripts).size !== shellScripts.length)
  throw new Error('shell: duplicate script src — classification ambiguous');
/* deep-local-101: TOTAL (entry-watchdog denominator) was trusted
 * and merely decremented by removed scripts — a stale TOTAL=999
 * shipped, so loading progress/stall reporting lied in both
 * worlds. Recompute it the way the watchdog counts: same-origin
 * script srcs + same-origin stylesheet/preload links + the one
 * dynamically appended world bundle. */
function expectedTotal(page) {
  /* deep-local-116: count what the watchdog can actually count —
   * real DOM resource elements, not tag-shaped text inside
   * comments or inline script/style bodies (a commented-out
   * <script src> inflated TOTAL and progress never reached the
   * denominator), and only elements the watchdog's note() accepts:
   * same-origin (non-http) src/href present, link rel token
   * stylesheet|preload. +1 = dynamically appended world bundle. */
  const dom = page.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/g, '$1$2')
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/g, '$1$2');
  const scripts = [...dom.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)]
    .filter(m => !/^https?:/.test(m[1])).length;
  const links = [...dom.matchAll(/<link\b[^>]*>/g)]
    .filter(m => {
      const rel = /\brel="([^"]*)"/.exec(m[0]);
      const href = /\bhref="([^"]+)"/.exec(m[0]);
      return rel && href && !/^https?:/.test(href[1]) &&
        rel[1].split(/\s+/).some(t => t === 'stylesheet' || t === 'preload');
    }).length;
  return scripts + links + 1;
}
{
  const m = /var TOTAL=(\d+),/.exec(shell);
  if (!m || Number(m[1]) !== expectedTotal(shell))
    throw new Error(`shell: TOTAL=${m ? m[1] : 'missing'} but watchdog-countable resources are ${expectedTotal(shell)} — loading progress would lie in both worlds`);
}
if (new Set(SHARED_SCRIPTS).size !== SHARED_SCRIPTS.length)
  throw new Error('SHARED_SCRIPTS has duplicates — classification ambiguous');
for (const mode of ['simulation', 'observation']) {
  const manifest = manifests[mode], other = manifests[mode === 'simulation' ? 'observation' : 'simulation'];
  if (manifest.entry !== mode) throw new Error(`${mode}: manifest entry is ${JSON.stringify(manifest.entry)}`);
  /* Manifest shape is pinned: an unknown/typo'd key (excludeDomId)
   * was silently ignored, shipping the DOM it meant to exclude;
   * page/pwaManifest were trusted as write paths, so a typo could
   * overwrite index.html or install the wrong world. */
  const MANIFEST_KEYS = ['entry', 'page', 'rule', 'excludeScripts', 'includeScripts', 'excludeDomIds', 'pwaManifest', 'excludeStyles'];
  for (const key of Object.keys(manifest))
    if (!MANIFEST_KEYS.includes(key)) throw new Error(`${mode}: manifest unknown key ${key} — typo would be silently ignored`);
  if (manifest.page !== mode + '.html') throw new Error(`${mode}: manifest page ${JSON.stringify(manifest.page)} is not ${mode}.html — refusing to write there`);
  if (manifest.pwaManifest !== mode + '.webmanifest') throw new Error(`${mode}: manifest pwaManifest ${JSON.stringify(manifest.pwaManifest)} is not ${mode}.webmanifest`);
  /* deep-local-101: the PWA file's CONTENTS were trusted blindly —
   * swapping id/start_url to the other world installed Simulation
   * as Observation and the builder passed. Pin identity to this
   * world and require its icons to exist. */
  {
    let pwa;
    try { pwa = JSON.parse(readFileSync(join(root, manifest.pwaManifest), 'utf8')); }
    catch (e) { throw new Error(`${mode}: pwaManifest ${manifest.pwaManifest} unreadable (${e.message})`); }
    const cap = mode[0].toUpperCase() + mode.slice(1);
    if (pwa.id !== './' + mode + '.html' || pwa.start_url !== './' + mode + '.html')
      throw new Error(`${mode}: pwaManifest id/start_url ${JSON.stringify(pwa.id)}/${JSON.stringify(pwa.start_url)} do not name ${mode}.html — installed app would open the wrong world`);
    if (!String(pwa.name || '').includes(cap) || !String(pwa.short_name || '').includes(cap))
      throw new Error(`${mode}: pwaManifest name/short_name do not name ${cap}`);
    if (!Array.isArray(pwa.icons) || !pwa.icons.length)
      throw new Error(`${mode}: pwaManifest icons missing`);
    for (const icon of pwa.icons)
      if (!icon || typeof icon.src !== 'string' || !icon.src)
        throw new Error(`${mode}: pwaManifest icon src missing`);
  }
  if (typeof manifest.rule !== 'string' || !manifest.rule) throw new Error(`${mode}: manifest rule missing`);
  for (const key of ['excludeDomIds', 'excludeStyles']) {
    if (!Array.isArray(manifest[key])) throw new Error(`${mode}: manifest ${key} missing or not an array`);
    if (new Set(manifest[key]).size !== manifest[key].length) throw new Error(`${mode}: manifest ${key} has duplicates`);
    for (const item of manifest[key])
      if (typeof item !== 'string' || !item) throw new Error(`${mode}: manifest ${key} entry ${JSON.stringify(item)} is not a non-empty string`);
  }
  for (const id of manifest.excludeDomIds)
    if (!shellIds.has(id)) throw new Error(`${mode}: manifest excludeDomIds ${id} not in shell — stale or typo'd exclusion`);
  for (const key of ['excludeScripts', 'includeScripts']) {
    if (!Array.isArray(manifest[key])) throw new Error(`${mode}: manifest ${key} missing or not an array`);
    if (new Set(manifest[key]).size !== manifest[key].length) throw new Error(`${mode}: manifest ${key} has duplicates`);
    for (const file of manifest[key])
      if (!shellScripts.includes(file)) throw new Error(`${mode}: manifest ${key} ${file} not in shell`);
  }
  for (const file of manifest.includeScripts) {
    if (manifest.excludeScripts.includes(file)) throw new Error(`${mode}: ${file} both included and excluded`);
    if (!other.excludeScripts.includes(file))
      throw new Error(`${mode}: includeScripts ${file} is not excluded by the other world — classify it shared or exclude it there`);
  }
}
for (const file of SHARED_SCRIPTS) {
  if (!shellScripts.includes(file)) throw new Error(`shared script ${file} not in shell — stale SHARED_SCRIPTS entry`);
  if (manifests.simulation.excludeScripts.includes(file) || manifests.observation.excludeScripts.includes(file))
    throw new Error(`shared script ${file} is excluded by a world manifest — classify it world-only, not shared`);
}
for (const file of shellScripts) {
  const simEx = manifests.simulation.excludeScripts.includes(file);
  const obsEx = manifests.observation.excludeScripts.includes(file);
  if (!simEx && !obsEx && !SHARED_SCRIPTS.includes(file))
    throw new Error(`unclassified shell script ${file}: add it to SHARED_SCRIPTS in tools/build-entries.mjs or exclude it in a world manifest — refusing to ship it to both worlds by default`);
}
/* deep-local-158 separation assertion: the shared list is exactly
 * the intersection of both worlds' shell scripts, every shared
 * script carries a reason, and no reason names a script that is
 * not shared. */
{
  const intersection = shellScripts.filter(f => !manifests.simulation.excludeScripts.includes(f)
    && !manifests.observation.excludeScripts.includes(f));
  const a = [...intersection].sort(), b = [...SHARED_SCRIPTS].sort();
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Error(`separation: shared intersection ${JSON.stringify(a)} != SHARED_SCRIPTS ${JSON.stringify(b)}`);
  for (const f of SHARED_SCRIPTS)
    if (!SHARED_SCRIPT_REASONS[f]) throw new Error(`separation: shared script ${f} has no named reason`);
  for (const f of Object.keys(SHARED_SCRIPT_REASONS))
    if (!SHARED_SCRIPTS.includes(f)) throw new Error(`separation: reason for non-shared script ${f}`);
}

/* Dynamic-load classification pre-pass (see DYNAMIC_SCRIPTS above).
 * Runs before any page/bundle is written. The bootstrap is shared
 * and names both app bundles behind the entry-lock ternary, so it
 * is excluded from the per-world literal scan and its ternary is
 * asserted exactly instead. Literal import() of three/lib paths is
 * shared library code; any other literal dynamic target must be
 * registered for the world whose corpus loads it. Non-literal
 * import(spec) (lunx-assets importmap/addons) cannot be scanned —
 * its specs are three/addons paths constructed by callers. */
for (const [file, worlds] of Object.entries(DYNAMIC_SCRIPTS)) {
  if (!existsSync(join(root, file))) throw new Error(`dynamic script ${file} not on disk — stale DYNAMIC_SCRIPTS entry`);
  if (shellScripts.includes(file)) throw new Error(`dynamic script ${file} is also a shell script — classify it one way only`);
  if (!Array.isArray(worlds) || !worlds.length || new Set(worlds).size !== worlds.length
      || worlds.some(w => w !== 'simulation' && w !== 'observation'))
    throw new Error(`dynamic script ${file}: worlds ${JSON.stringify(worlds)} invalid`);
}
{
  const bootstrap = readFileSync(join(root, 'renderer-bootstrap.js'), 'utf8');
  if (!bootstrap.includes("lock==='simulation'?'simulation-app.js':'observation-app.js'"))
    throw new Error('renderer-bootstrap: entry-lock app-bundle ternary not found — a world could load the other world\'s app');
}
const dynamicReferenced = new Set(['simulation-app.js', 'observation-app.js']); /* via bootstrap ternary */;
/* deep-local-101: the scan recognised only single-quoted literals
 * in a few call shapes. Proven bypasses that shipped to both
 * worlds: new Worker("universe-flight-worker.js") in shared code,
 * import(`universe-audio.js`), import('universe-audio.js'+search)
 * (closing-paren requirement), and a static
 * import … from './universe-observation.js' inside a module
 * worker. Extraction now covers every quote style, concatenation
 * after a complete filename, importScripts anywhere, static
 * import/export-from, .src= and fetch() of a script — and refuses
 * interpolated/concatenated targets it cannot classify. A target
 * that is already a classified shell script is judged by that
 * classification (included here = fine, excluded = wrong-world,
 * including lib/satellite.min.js); vendored lib/ paths that are
 * not shell scripts and three/ specifiers stay exempt. */
function dynamicTargets(src, mode, where) {
  const targets = new Set();
  const add = (raw, complete) => {
    const spec = raw.split('?')[0];
    if (spec.includes('${'))
      throw new Error(`${mode}: interpolated dynamic load ${raw} in ${where} cannot be classified — name the file literally and register it in DYNAMIC_SCRIPTS`);
    if (!complete && !/\.(?:js|mjs)$/.test(spec))
      throw new Error(`${mode}: concatenated dynamic load ${raw}… in ${where} cannot be classified — name the file literally and register it in DYNAMIC_SCRIPTS`);
    if (spec === 'three' || spec.startsWith('three/')) return;
    const file = spec.replace(/^\.\//, '');
    if (file.startsWith('lib/') && !shellScripts.includes(file)) return; /* vendored, not a world script */
    targets.add(file);
  };
  const call = (re, jsOnly) => {
    for (const m of src.matchAll(re)) {
      const spec = m[2];
      if (jsOnly && !/\.(?:js|mjs)(?:\?|$)/.test(spec) && !spec.includes('${')) continue;
      const rest = src.slice(m.index + m[0].length);
      add(spec, !/^\s*\+/.test(rest));
    }
  };
  call(/\bversionedUrl\(\s*(['"`])([^'"`]+)\1/g, false);
  call(/\bnew\s+Worker\(\s*(['"`])([^'"`]+)\1/g, false);
  call(/\bimport\(\s*(['"`])([^'"`]+)\1/g, false);
  call(/\.src\s*=\s*(['"`])([^'"`]+)\1/g, true);
  call(/\bfetch\(\s*(['"`])([^'"`]+)\1/g, true);
  for (const stmt of src.matchAll(/\bimportScripts\(([^)]*)\)/g))
    for (const m of stmt[1].matchAll(/(['"`])([^'"`]+\.(?:js|mjs))\1/g)) add(m[2], true);
  for (const m of src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s*)?(['"`])([^'"`]+)\1/g))
    add(m[2], true);
  for (const m of src.matchAll(/['"`](simulation|observation)-app\.js['"`]/g)) targets.add(m[1] + '-app.js');
  return targets;
}
for (const mode of ['simulation', 'observation']) {
  const included = shellScripts.filter(f => !manifests[mode].excludeScripts.includes(f) && f !== 'renderer-bootstrap.js');
  const corpus = shell + filterApp(sharedApp, mode)
    + included.map(f => readFileSync(join(root, f), 'utf8')).join('');
  for (const file of dynamicTargets(corpus, mode, mode + ' corpus')) {
    if (shellScripts.includes(file)) {
      if (manifests[mode].excludeScripts.includes(file))
        throw new Error(`${mode}: dynamic load ${file} is excluded by ${mode} — wrong-world code would load at runtime`);
      continue;
    }
    const worlds = DYNAMIC_SCRIPTS[file];
    if (!worlds)
      throw new Error(`${mode}: unclassified dynamic load ${file}: register it in DYNAMIC_SCRIPTS in tools/build-entries.mjs with its allowed worlds — refusing to ship it by default`);
    if (!worlds.includes(mode))
      throw new Error(`${mode}: dynamic load ${file} is ${worlds.join('/')}-only — wrong-world code would load at runtime`);
    dynamicReferenced.add(file);
  }
  /* Transitive: a worker/lazy script allowed here must not pull in
   * a script this world excludes, by any load shape. */
  for (const [file, worlds] of Object.entries(DYNAMIC_SCRIPTS)) {
    if (!worlds.includes(mode) || file.endsWith('-app.js')) continue;
    const src = readFileSync(join(root, file), 'utf8');
    for (const dep of dynamicTargets(src, mode, file)) {
      if (shellScripts.includes(dep)) {
        if (manifests[mode].excludeScripts.includes(dep))
          throw new Error(`${mode}: dynamic script ${file} pulls ${dep}, which ${mode} excludes — wrong-world code via worker`);
      } else if (!DYNAMIC_SCRIPTS[dep] || !DYNAMIC_SCRIPTS[dep].includes(mode)) {
        throw new Error(`${mode}: dynamic script ${file} pulls unclassified ${dep} — register it in DYNAMIC_SCRIPTS or classify it in the shell`);
      }
    }
  }
}
for (const file of Object.keys(DYNAMIC_SCRIPTS))
  if (!dynamicReferenced.has(file))
    throw new Error(`dynamic script ${file} is registered but loaded by no allowed world — stale DYNAMIC_SCRIPTS entry`);

for (const mode of ['simulation', 'observation']) {
  const manifest = manifests[mode];
  let page = shell, removed = 0;
  for (const file of manifest.excludeScripts) {
    const tag = new RegExp(`<script[^>]*src="${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^"]*"[^>]*></script>\n?`);
    if (!tag.test(page)) throw new Error(`${mode}: ${file} not found`);
    page = page.replace(tag, ''); removed++;
  }
  for (const file of manifest.excludeStyles || []) {
    const tag = new RegExp(`<link[^>]*href="${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^"]*"[^>]*>\n?`);
    if (!tag.test(page)) throw new Error(`${mode}: style ${file} not found`);
    page = page.replace(tag, '');
  }
  for (const id of manifest.excludeDomIds || []) page = removeById(page, id, mode);
  /* deep-local-60 separation: wrong-world chrome removed at build,
   * never hidden/detached at runtime. Picker click handler is dead
   * in both worlds (picker lives in index.html only). */
  /* deep-local-88: assert the removal actually matched — a shell
   * reformat must fail the build here, not ship a dead picker
   * handler into both worlds. */
  const beforePickerRemoval = page;
  page = page.replace(/ document\.addEventListener\('click',function\(e\)\{if\(ready\)return;[\s\S]*?paint\(\);\},true\);\n/, '');
  if (page === beforePickerRemoval) throw new Error(mode + ': picker click-handler removal did not match shell');
  if (mode === 'simulation') {
    /* Balanced removal, not first-</header>: a comment or nested
     * header inside the observatory chrome truncated the old
     * non-greedy replace and shipped the remainder (deep-local-101). */
    const header = /<(header)\b(?:[^>"']|"[^"]*"|'[^']*')*?\bclass="top"(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(page);
    if (!header) throw new Error('simulation: observatory header not found to strip');
    page = removeBalanced(page, header, mode, 'header.top', true);
  } else {
    page = page.replace(/<button class="mode-btn" data-mode="(?:flight|launch)"[^>]*>[^<]*<\/button>\n/g, '');
  }
  /* deep-local-78 dead stack retired + cockpitMount deleted from shell:
     neither world may reference them again. */
  /* deep-local-98 transit/flight/voyage dead stack retired:
     universe-transit.js start() had no caller in either world;
     flight/voyage mode unreachable in both (Observation setMode
     refuses flight, button stripped; Simulation inert stubs).
     Neither world may reference them again. Observation
     teleport/fly connected travel is live and untouched. */
  for (const bad of ['cockpitMount','universe-cockpit','universe-gfx.js','universe-human.js','universe-missions.js','universe-core.js','universe-scene.js','universe-stream.js','universe-falcon-tex.js','universe-transit.js','universe-retarget.js','universe-sim-observation.js','transitHud','flightHud'])
    if (page.includes('src="'+bad)||page.includes('href="'+bad)||page.includes('id="'+bad+'"')) throw new Error(mode+': retired dead-stack leak '+bad);
  for (const bad of ['entryPickObservation','entryPickSimulation']) if (page.includes(bad)) throw new Error(mode+': dead picker handler '+bad);
  if (mode === 'simulation' && page.includes('<header class="top">')) throw new Error('simulation: observatory header leak');
  if (mode === 'observation' && /data-mode="(?:flight|launch)"/.test(page)) throw new Error('observation: flight/launch mode button leak');
  if (!/var TOTAL=\d+,/.test(page)) throw new Error(mode + ': TOTAL missing');
  page = page.replace(/var TOTAL=(\d+),/, (m, n) => `var TOTAL=${Number(n) - removed},`);
  if (Number(/var TOTAL=(\d+),/.exec(page)[1]) !== expectedTotal(page))
    throw new Error(`${mode}: TOTAL does not match watchdog-countable resources ${expectedTotal(page)}`);
  if (!page.includes('<div id="appLoading"')) throw new Error(mode + ': anchor missing');
  /* deep-local-116: watchdog UI must ship in BOTH worlds exactly
   * once — it was absent everywhere, so paint() returned early and
   * a stall/failure showed only the static ring forever. */
  for (const id of ['entryLoadStatus', 'entryLoadReload', 'entryLoadWait']) {
    const n = (page.match(new RegExp('id="' + id + '"', 'g')) || []).length;
    if (n !== 1) throw new Error(`${mode}: watchdog UI #${id} count ${n} — entry stall/failure UI must ship exactly once`);
  }
  page = page.replace('<div id="appLoading"', `<script>window.__UNIVERSE_ENTRY_LOCK='${mode}';window.__entryPendingChoice='${mode}';</script>\n<div id="appLoading"`);
  /* deep-local-101: exactly one literal lock/pending assignment,
   * naming this world. A second assignment later in the shell
   * silently overrode the baked lock (proven injection) and the
   * bootstrap then loaded the other world's app. */
  for (const key of ['__UNIVERSE_ENTRY_LOCK', '__entryPendingChoice']) {
    const assigns = [...page.matchAll(new RegExp(key + "\\s*=\\s*'(simulation|observation)'", 'g'))].map(m => m[1]);
    if (assigns.length !== 1 || assigns[0] !== mode)
      throw new Error(`${mode}: ${key} literal assignments ${JSON.stringify(assigns)} — exactly one, naming ${mode}, may ship`);
  }
  /* deep-local-88: own PWA manifest is mandatory and the replace is
   * asserted — silently keeping the shared manifest.webmanifest
   * would install both worlds as one app. */
  if (!manifest.pwaManifest) throw new Error(mode + ': manifest pwaManifest missing');
  if (!existsSync(join(root, manifest.pwaManifest))) throw new Error(`${mode}: pwaManifest ${manifest.pwaManifest} not on disk`);
  if (!page.includes('href="manifest.webmanifest"')) throw new Error(mode + ': shared PWA manifest link not found to replace');
  page = page.replace('href="manifest.webmanifest"', `href="${manifest.pwaManifest}"`);
  if (!page.includes(`href="${manifest.pwaManifest}"`) || page.includes('href="manifest.webmanifest"'))
    throw new Error(mode + ': PWA manifest replace failed');
  page = page.replace(/<title>[^<]*<\/title>/, `<title>Universe — ${mode === 'simulation' ? 'Simulation' : 'Observation'}</title>`);
  if (!page.includes(`<title>Universe — ${mode === 'simulation' ? 'Simulation' : 'Observation'}</title>`))
    throw new Error(mode + ': world title replace failed');
  for (const f of manifest.excludeScripts) if (page.includes('src="'+f)) throw new Error(`${mode}: forbidden script ${f}`); /* comment mentions are not loads */
  for (const f of manifest.includeScripts) if (!page.includes('src="'+f)) throw new Error(`${mode}: includeScripts ${f} missing from page`); /* deep-local-88 honoured, not ignored */
  for (const f of manifest.excludeStyles || []) if (page.includes(f)) throw new Error(`${mode}: forbidden style ${f}`);
  for (const id of manifest.excludeDomIds || []) if (page.includes(`id="${id}"`)) throw new Error(`${mode}: forbidden DOM ${id}`);
  
for (const bad of ['entryPicker','entryHeroCanvas','picker.js','picker.css']) if (page.includes(bad)) throw new Error(mode+': picker leak '+bad);
  /* deep-local-53 own app/style per world. deep-local-101: assert
   * the rename landed and no shared/other-world stylesheet or app
   * reference survives — replaceAll alone was silent if the shell
   * references were renamed. */
  page=page.replaceAll('style.css',`${mode}.css`).replaceAll('app.js',`${mode}-app.js`);
  const otherMode = mode === 'simulation' ? 'observation' : 'simulation';
  if (!page.includes(`href="${mode}.css`) || !page.includes(`href="${mode}-app.js`))
    throw new Error(`${mode}: own ${mode}.css/${mode}-app.js references missing after rename`);
  if (new RegExp(`(?:src|href)="(?:\\./)?(?:style\\.css|app\\.js|${otherMode}\\.css|${otherMode}-app\\.js)`).test(page))
    throw new Error(`${mode}: shared or ${otherMode} stylesheet/app reference survived rename`);
  const worldApp=filterApp(sharedApp,mode);
  for (const bad of ['UniverseTransit','UniverseRetarget','data-flyto','data-voyage','applyManeuverNode','rocketDeltaV','flightWarpReadout','fmtDur('])
    if (worldApp.includes(bad)) throw new Error(mode+': retired transit/flight/voyage leak '+bad); /* deep-local-98 */
  /* deep-local-158 separation assertion on the generated bundle:
   * Simulation contains no Observation chrome/travel entry
   * points; Observation contains no Simulation flight solver,
   * capsule, guidance or launch entry points. Stubs keep names
   * inert, so assert on real-implementation markers. */
  if (mode === 'simulation') {
    for (const bad of ['UniverseObservation.','function observationTeleport(to,opts)','function observationLand(id)','class="top"'])
      if (worldApp.includes(bad) || page.includes(bad)) throw new Error('simulation: Observation chrome leak ' + bad);
  } else {
    for (const bad of ['lcContinueDragon(st)','flownCapsuleModel','UniverseGuidance','UniverseFalcon','adoptCapsule','compileCapsuleForDestination','capsule-ready','drain-evictions'])
      if (worldApp.includes(bad)) throw new Error('observation: Simulation physics/flight leak ' + bad);
  }
  /* deep-local-81: skip the on-disk ${mode}-app.js (previous build);
   * worldApp above is this build's fresh bundle, so stale ids/classes
   * from the last regen cannot keep CSS rules alive. */
  /* deep-local-88: an unreadable corpus script throws. Returning ''
   * stripped CSS rules on incomplete evidence — a missing/renamed
   * script silently unstyled its dynamic DOM in that world. */
  const corpus=page+worldApp+[...page.matchAll(/(?:src|href)="([^"?]+\.js)/g)].filter(m=>m[1]!==`${mode}-app.js`).map(m=>{try{return readFileSync(join(root,m[1]),'utf8')}catch(e){throw new Error(`${mode}: unreadable CSS corpus script ${m[1]} (${e.code||e.message}) — refusing to strip CSS on incomplete evidence`)}}).join('');
  /* deep-local-162: strip+validate before any write, so a strip
   * fault cannot leave a half-generated world on disk. Corpus
   * above deliberately reads the unstripped bundle (CSS evidence). */
  const bundleApp=strippedBundle(worldApp,mode);
  /* integrate230 cold-entry: module scripts shipped ~809 KB of
   * block comments cold (guidance alone 133 KB) while only the
   * app bundle was comment-stripped (162). Ship generated
   * comment-stripped copies under gen/ for every non-lib page
   * script, same stripper/validation (parse, fixed point, line
   * count preserved); source modules keep comments for readers
   * and workers/dynamic loads still read source. No code or
   * quality change: comments only. */
  mkdirSync(join(root,'gen'),{recursive:true});
  page=page.replace(/<script([^>]*\bsrc=")((?:universe-|lunx-|renderer-bootstrap)[^"?]+\.js)(\?[^"]*)?"/g,(m,pre,file,q)=>{
    const src=readFileSync(join(root,file),'utf8');
    const stripped=stripComments(src,mode).replace(/[ \t]+\n/g,'\n');
    if(stripComments(stripped,mode)!==stripped)throw new Error(mode+': gen strip not fixed point '+file);
    if((stripped.match(/\n/g)||[]).length!==(src.match(/\n/g)||[]).length)throw new Error(mode+': gen strip line count '+file);
    try{new Script(stripped,{filename:'gen/'+file});}catch(e){throw new Error(mode+': gen stripped '+file+' does not parse: '+e.message);}
    writeFileSync(join(root,'gen',file),stripped);
    return '<script'+pre+'gen/'+file+(q||'')+'"';
  });
  writeFileSync(join(root,`${mode}.css`),`/* ${mode} generated */\n`+filterCss(sharedCss,page,corpus,mode).replace(/\n{2,}/g,'\n'));
  writeFileSync(join(root,`${mode}-app.js`),`/* ${mode} generated; do not edit. */\nwindow.__UNIVERSE_ENTRY_LOCK='${mode}';\n`+bundleApp);
  writeFileSync(join(root, manifest.page), page);
  console.log(`${manifest.page}: -${removed} scripts, -${(manifest.excludeDomIds||[]).length} DOM, pwa ${manifest.pwaManifest}, own ${mode}-app.js/${mode}.css`);
}
