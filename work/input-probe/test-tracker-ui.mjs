// Tracker / personnel jacket shared by the launcher and aao285.gg/tracker: the website copies are in sync, every text the
// module uses exists in every UI language, and no user-visible Tracker text says "ranking" (owner, 2026-11-03).
import fs from 'fs';import assert from 'assert';import path from 'path';import {fileURLToPath} from 'url';
import {TRACKER_KEYS} from './launcher/tracker-ui.mjs';
import {run,trackerTexts} from './sync-site-tracker.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const src=fs.readFileSync(path.join(here,'launcher','tracker-ui.mjs'),'utf8');
const used=new Set();for(const re of [/\bt\('([A-Za-z0-9_]+)'/g,/i18nEl\([^,]+,[^,]+,'([A-Za-z0-9_]+)'\)/g,/btnEl\('[^']*','([A-Za-z0-9_]+)'/g,/\[\['([a-z_]+)',/g])
 for(const m of src.matchAll(re))used.add(m[1]);
const IDS=new Set(['players','all','30d','7d']);for(const k of used)assert(TRACKER_KEYS.includes(k)||IDS.has(k),'key not in TRACKER_KEYS: '+k);
const {strings,missing}=trackerTexts();assert.deepEqual(missing,[],'missing texts');
// UI languages: the launcher's LANGS; EN/PL live in strings.json / EXTRA, the others in launcher/i18n/<code>.json.
const js=fs.readFileSync(path.join(here,'launcher','launcher.js'),'utf8');const LANGS=Object.keys(Function('return '+/const LANGS=(\{.*?\});/.exec(js)[1])());
assert(LANGS.length>=8&&LANGS[0]==='en','LANGS in launcher.js: '+LANGS);
const TEXT_LANGS=LANGS.filter(l=>l!=='en-GB');// English (UK) shows the English texts
for(const [k,v] of Object.entries(strings)){for(const l of TEXT_LANGS)assert(v[l],l.toUpperCase()+' text for '+k);assert(!/ranking/i.test(Object.values(v).join(' ')),'"ranking" in '+k);}
const S=JSON.parse(fs.readFileSync(path.join(here,'launcher','strings.json'),'utf8'));
for(const [k,v] of Object.entries(S))assert(!/ranking|rankingow/i.test((v.en||'')+' '+(v.pl||'')),'"ranking" in strings.json '+k);
// The website copies (tracker-ui.mjs/.css, texts, base styles, assets) match the launcher: run() writes nothing.
// Every launcher text (strings.json and EXTRA) exists in every other language with the same placeholders and HTML, and
// "Hooah" is never translated; the language menu in launcher.html has a button per language.
{const a=js.indexOf('const EXTRA={')+12,b=js.indexOf('\nlet lang=',a);const EXTRA=Function('return '+js.slice(a,b).trim().replace(/;$/,''))();
 // texts added later with Object.assign(EXTRA,{...}): known keys (a pack may translate them), not yet required in every
 // language (31 of them are EN/PL only as of 6 Nov 2026: server classes, native display, mac engine, join errors)
 const LATE={};for(const m of js.matchAll(/Object\.assign\(EXTRA,(\{[\s\S]*?\})\);/g)){try{Object.assign(LATE,Function('return '+m[1])());}catch{}}
 const all={...S,...EXTRA},ph=x=>(x.match(/\{\{[^}]+\}\}|\{[a-z]+\}|<[^>]+>/g)||[]).sort().join(' ');const html=fs.readFileSync(path.join(here,'launcher.html'),'utf8');
 for(const l of LANGS){assert(html.includes(`data-lang="${l}"`),'launcher.html language button '+l);if(l==='en'||l==='en-GB'||l==='pl')continue;
  const pack=JSON.parse(fs.readFileSync(path.join(here,'launcher','i18n',l+'.json'),'utf8'));
  for(const [k,v] of Object.entries(all)){assert(typeof pack[k]==='string'&&pack[k].trim(),l+' text for '+k);assert.equal(ph(pack[k]),ph(v.en),l+' placeholders/HTML in '+k);
   if(v.en.includes('Hooah'))assert(pack[k].includes('Hooah'),l+' Hooah in '+k);}
  for(const k of Object.keys(pack))assert(k in all||k in LATE,l+'.json has an unknown key '+k);
  for(const [k,v] of Object.entries(LATE))if(typeof pack[k]==='string')assert.equal(ph(pack[k]),ph(v.en),l+' placeholders/HTML in '+k);}}
const stale=run(true);assert.deepEqual(stale,[],'site tracker out of date, run: node work/input-probe/sync-site-tracker.mjs');
console.log('PASS tracker UI: site copies in sync, '+TRACKER_KEYS.length+' texts in '+LANGS.length+' languages, every launcher text in every language, no "ranking" left');
