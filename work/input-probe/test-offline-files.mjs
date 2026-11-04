// Game files on phones (launcher/offline-files.mjs, offline-files-worker.mjs, page-store.mjs pinning): map sets, the
// recommended list, where it is enabled, pinned pages surviving eviction, and every text in strings.json.
import assert from 'assert';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
import {createPageStore} from './page-store.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
globalThis.location??={search:''};
const {mapKeys,mapFiles,allKeys,bytesOf,recommendedMaps,offlineWanted,RECOMMENDED_FALLBACK,PAGE}=await import('./launcher/offline-files.mjs');
const MB=PAGE;
const sizes={'Maps/Urban_Assault.aao':2.5*MB,'Briefings/Urban_Assault.txt':80,'Briefings/Urban_Assault_team0.txt':40,'Briefings/Urban_Assault_Other.txt':10,
 'Textures/T_AA2_Tile.utx':3*MB,'Sounds/S_X.uax':2*MB+5,'System/Core.int':100,'Maps/Pool_day.aao':MB+1};
// Map set: the preload pages (dropping unknown files and pages past the end) plus the whole map package and briefings.
{const list={pages:['Sounds/S_X.uax#1','System/Core.int#0','Textures/T_AA2_Tile.utx#1','Textures/T_AA2_Tile.utx#9','Gone/x.u#0']};
 const k=mapKeys('Urban_Assault',list,sizes);
 assert.deepEqual([...k].sort(),['Briefings/Urban_Assault.txt#0','Briefings/Urban_Assault_team0.txt#0','Maps/Urban_Assault.aao#0','Maps/Urban_Assault.aao#1','Maps/Urban_Assault.aao#2','Sounds/S_X.uax#0','Sounds/S_X.uax#1','Sounds/S_X.uax#2','System/Core.int#0','Textures/T_AA2_Tile.utx#0','Textures/T_AA2_Tile.utx#1','Textures/T_AA2_Tile.utx#2']);
 assert.equal(bytesOf(k,sizes),100+3*MB+2.5*MB+80+40+2*MB+5);
 assert.deepEqual(mapFiles('pool_day',sizes),['Maps/Pool_day.aao']);
 assert.equal(mapKeys('Pool_day',null,sizes).size,2);
 assert.equal(allKeys(sizes).size,3+1+1+1+3+3+1+2);}
// Recommended: ranked pools + official servers' maps, fallback when the server says nothing.
assert.deepEqual(recommendedMaps({modes:[{pool:['Urban_Assault','Tunnel']},{pool:['Tunnel','Bridge']}],servers:[{official:true,mapPackage:'SFSnakePlain?game=x'},{official:false,mapPackage:'Canyon'},{official:true,demo:true,mapPackage:'Dusk'}]}),['Urban_Assault','Tunnel','Bridge','SFSnakePlain']);
assert.deepEqual(recommendedMaps({}),RECOMMENDED_FALLBACK);
// The fallback matches matchmaking.py's pools.
{const py=fs.readFileSync(path.join(here,'matchmaking.py'),'utf8');const pools=/POOLS=\{([\s\S]*?)\}\n/.exec(py)[1];const maps=new Set([...pools.matchAll(/'([A-Za-z0-9_]+)'/g)].map(m=>m[1]).filter(x=>!/^\d+v\d+$/.test(x)));
 for(const m of maps)assert(RECOMMENDED_FALLBACK.includes(m),'RECOMMENDED_FALLBACK misses pool map '+m);
 for(const m of RECOMMENDED_FALLBACK)assert(fs.existsSync(path.join(here,'preload',m+'.json'))||m==='SFSnakePlain','no preload list for '+m);}
// Enabled: phones in the Android app or a home-screen app; never the desktop browser; ?offline=1/0 for tests.
assert.equal(offlineWanted({platform:{inApp:true},mobile:true,search:''}),true);
assert.equal(offlineWanted({platform:{standalone:true},mobile:true,search:''}),true);
assert.equal(offlineWanted({platform:{},mobile:true,search:''}),false);
assert.equal(offlineWanted({platform:{standalone:true},mobile:false,search:''}),false);
assert.equal(offlineWanted({platform:{},mobile:false,search:'?offline=1'}),true);
assert.equal(offlineWanted({platform:{inApp:true},mobile:true,search:'?offline=0'}),false);
// Pinned pages are never evicted; the store evicts only cache pages and refuses when only pinned ones are left.
{const mem=()=>{let b=new Uint8Array(0);return {read:(o,{at})=>{o.set(b.subarray(at,at+o.length));return Math.min(o.length,Math.max(0,b.length-at));},
  write:(d,{at})=>{if(at+d.length>b.length){const n=new Uint8Array(at+d.length);n.set(b);b=n;}b.set(d,at);return d.length;},getSize:()=>b.length,truncate:n=>{b=b.slice(0,n);},flush(){},close(){}};};
 const sz={'a.u':20*1024,'b.u':20*1024};const pinned=new Set(['a.u#0','a.u#1','a.u#2','a.u#3']);
 const st=createPageStore({data:mem(),index:mem()},{pageSize:1024,maxBytes:20*1024,sizes:sz,pinned});
 for(let i=0;i<4;i++)assert(st.put('a.u',i,new Uint8Array(1024).fill(i+1)));
 for(let i=0;i<40;i++)st.put('b.u',i%20,new Uint8Array(1024).fill(9));
 for(let i=0;i<4;i++){assert(st.has('a.u',i),'pinned page evicted '+i);assert.equal(st.get('a.u',i)[0],i+1);}
 const full=createPageStore({data:mem(),index:mem()},{pageSize:1024,maxBytes:2*1024,sizes:sz,pinned:new Set(['a.u#0','a.u#1'])});
 assert(full.put('a.u',0,new Uint8Array(1024)));assert(full.put('a.u',1,new Uint8Array(1024)));assert.equal(full.put('b.u',0,new Uint8Array(1024)),false);assert(full.has('a.u',0)&&full.has('a.u',1));}
// Every of* text the module uses is in strings.json (test-tracker-ui.mjs checks the other six languages).
{const src=fs.readFileSync(path.join(here,'launcher','offline-files.mjs'),'utf8');const S=JSON.parse(fs.readFileSync(path.join(here,'launcher','strings.json'),'utf8'));
 const used=new Set([...src.matchAll(/\bt\('([A-Za-z0-9_]+)'|data-i18n="([A-Za-z0-9_]+)"/g)].map(m=>m[1]||m[2]));assert(used.size>=30,'texts found: '+used.size);
 for(const k of used)assert(S[k]?.en&&S[k]?.pl,'strings.json misses '+k);}
console.log('PASS offline files: map sets, recommended maps, phone-only, pinned pages kept, texts');
