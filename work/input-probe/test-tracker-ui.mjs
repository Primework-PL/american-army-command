// Tracker / personnel jacket shared by the launcher and aao285.gg/tracker: the website copies are in sync, every text the
// module uses exists in EN and PL, and no user-visible Tracker text says "ranking" (owner, 2026-11-03).
import fs from 'fs';import assert from 'assert';import path from 'path';import {fileURLToPath} from 'url';
import {TRACKER_KEYS} from './launcher/tracker-ui.mjs';
import {run,trackerTexts} from './sync-site-tracker.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const src=fs.readFileSync(path.join(here,'launcher','tracker-ui.mjs'),'utf8');
const used=new Set();for(const re of [/\bt\('([A-Za-z0-9_]+)'/g,/i18nEl\([^,]+,[^,]+,'([A-Za-z0-9_]+)'\)/g,/btnEl\('[^']*','([A-Za-z0-9_]+)'/g,/\[\['([a-z_]+)',/g])
 for(const m of src.matchAll(re))used.add(m[1]);
const IDS=new Set(['players','all','30d','7d']);for(const k of used)assert(TRACKER_KEYS.includes(k)||IDS.has(k),'key not in TRACKER_KEYS: '+k);
const {strings,missing}=trackerTexts();assert.deepEqual(missing,[],'missing texts');
for(const [k,v] of Object.entries(strings)){assert(v.en&&v.pl,'EN and PL for '+k);assert(!/ranking|rankingow/i.test(v.en+' '+v.pl),'"ranking" in '+k);}
const S=JSON.parse(fs.readFileSync(path.join(here,'launcher','strings.json'),'utf8'));
for(const [k,v] of Object.entries(S))assert(!/ranking|rankingow/i.test((v.en||'')+' '+(v.pl||'')),'"ranking" in strings.json '+k);
// The website copies (tracker-ui.mjs/.css, texts, base styles, assets) match the launcher: run() writes nothing.
const stale=run(true);assert.deepEqual(stale,[],'site tracker out of date, run: node work/input-probe/sync-site-tracker.mjs');
console.log('PASS tracker UI: site copies in sync, '+TRACKER_KEYS.length+' texts in EN and PL, no "ranking" left');
