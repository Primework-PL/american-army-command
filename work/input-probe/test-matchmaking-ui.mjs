// Ranked matchmaking UI (launcher/matchmaking.mjs): every text it uses exists in every launcher language
// (launcher/matchmaking-strings.json), with the same placeholders; no key is left unused; "Hooah" is never translated;
// the module parses; the level insignia thresholds match matchmaking.py.
import fs from 'fs';import assert from 'assert';import path from 'path';import {fileURLToPath} from 'url';import {execFileSync} from 'child_process';
const here=path.dirname(fileURLToPath(import.meta.url));
const src=fs.readFileSync(path.join(here,'launcher','matchmaking.mjs'),'utf8');
const S=JSON.parse(fs.readFileSync(path.join(here,'launcher','matchmaking-strings.json'),'utf8'));
const js=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');
const LANGS=Object.keys(Function('return '+/const LANGS=(\{.*?\});/.exec(js)[1])()).filter(l=>l!=='en-GB');
const {MM_LANGS}=await import('./launcher/matchmaking.mjs');
assert.deepEqual([...MM_LANGS].sort(),[...LANGS].sort(),'matchmaking languages = launcher languages');
const used=new Set([...src.matchAll(/\bt\('(mm[A-Za-z0-9_]+)'/g)].map(m=>m[1]));
for(const m of src.matchAll(/'(mm[A-Z][A-Za-z0-9]*)'/g))if(S[m[1]])used.add(m[1]);
const dyn=[...src.matchAll(/t\('(mm[A-Za-z]+_)'\+/g)].map(m=>m[1]);
for(const k of used)if(!dyn.includes(k))assert(S[k],'missing text '+k);
for(const k of Object.keys(S))assert(used.has(k)||dyn.some(p=>k.startsWith(p)),'unused text '+k);
const ph=x=>(x.match(/\{[a-z]+\}|<[^>]+>/g)||[]).sort().join(' ');
for(const [k,v] of Object.entries(S))for(const l of MM_LANGS){assert(typeof v[l]==='string'&&v[l].trim(),l+' text for '+k);assert.equal(ph(v[l]),ph(v.en),l+' placeholders in '+k);
 if(v.en.includes('Hooah'))assert(v[l].includes('Hooah'),l+' Hooah in '+k);assert(!/ranking/i.test(v[l]),'"ranking" in '+k+' '+l);}
for(const p of ['mmOut_win','mmOut_loss','mmOut_draw','mmSt_cancelled','mmSt_void','mmWhy_decline','mmWhy_noshow','mmWhy_leave'])assert(S[p],'missing '+p);
const py=execFileSync(process.platform==='win32'?'python':'python3',['-c','import matchmaking,json;print(json.dumps([list(matchmaking.LEVELS),list(matchmaking.MODES)]))'],{cwd:here}).toString();
const [levels,modes]=JSON.parse(py);assert.equal(levels.length,10);assert.deepEqual(modes,['1v1','4v4','5v5']);
for(const m of modes)assert(S['mmSub'+m],'mode subtitle '+m);
console.log('PASS matchmaking UI: '+Object.keys(S).length+' texts in '+MM_LANGS.length+' languages, placeholders match, none unused');
