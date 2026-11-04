// Game files installer for phones (launcher/offline-files.mjs): downloads game-file pages into the same browser page
// store the engine reads (page-store.mjs, OPFS aac-pages/), so a join later reads them from disk. Runs in a worker
// because the store uses synchronous access handles; the handles are exclusive, so the launcher closes this worker
// before the engine starts (and the engine's store is gone when this one opens: the game is not running then).
// Messages in:  {cmd:'status', keys}                 -> {type:'status', have, missing, missingBytes, stats}
//               {cmd:'install', keys, want, meta}    -> {type:'progress', ...} ... {type:'done'|'paused'|'error'}
//                 keys: pages to download now; want: every page to keep (written to installed.json, pinned)
//               {cmd:'pause'}                        -> the running install stops after the requests in flight
//               {cmd:'check', keys}                  -> HEAD every file: changed files (other ETag) are dropped;
//                                                       {type:'checked', missing, missingBytes, changed}
//               {cmd:'forget', want, meta}           -> rewrites installed.json (Remove of a set, keeps the cache)
//               {cmd:'remove'}                       -> deletes the whole store; {type:'removed'}
//               {cmd:'close'}                        -> {type:'closed'} (handles released)
// Every message may carry sizes (files.json + files-extra.json) and base (URL of the game root, raw-files/ under it).
import {openPageStore,readInstalled,INSTALLED_FILE} from './page-store.mjs';
const DIR='aac-pages',PAGE=1<<20;
let store=null,sizes=null,base=null,running=null,pauseAsked=false;
const post=m=>self.postMessage(m);
const split=k=>{const i=k.lastIndexOf('#');return [k.slice(0,i),Number(k.slice(i+1))];};
const pageBytes=(path,page)=>Math.max(0,Math.min(PAGE,(sizes[path]||0)-page*PAGE));
async function dir(){const root=await navigator.storage.getDirectory();return root.getDirectoryHandle(DIR,{create:true});}
async function quota(){try{const e=await navigator.storage.estimate();return e||{};}catch{return {};}}
async function open(want){
 if(store)return store;
 // The installer may use what the browser allows (95% of the quota, minus other site data), not the engine's half.
 const e=await quota();let maxBytes=0;if(e.quota)maxBytes=Math.max(256<<20,e.quota*0.95-Math.max(0,(e.usage||0)-await storeBytes()));
 store=await openPageStore({sizes,log:line=>post({type:'log',line}),maxBytes,pinned:want?new Set(want):null});
 if(!store)throw Object.assign(Error('Browser storage is not available (no OPFS, or the game is open in another tab).'),{code:'nostore'});
 return store;}
async function storeBytes(){try{const d=await dir();let n=0;for(const name of ['pages.bin','index.json']){try{n+=(await (await d.getFileHandle(name)).getFile()).size;}catch{}}return n;}catch{return 0;}}
function close(){if(store){try{store.close();}catch{}store=null;}}
async function writeInstalled(manifest){
 const d=await dir();const f=await d.getFileHandle(INSTALLED_FILE,{create:true});
 const bytes=new TextEncoder().encode(JSON.stringify({format:1,...manifest,at:Date.now()}));
 if(f.createSyncAccessHandle){const h=await f.createSyncAccessHandle();try{h.truncate(0);h.write(bytes,{at:0});h.flush();}finally{h.close();}}
 else{const w=await f.createWritable();await w.write(bytes);await w.close();}}
function missingOf(keys){let missing=0,missingBytes=0;for(const k of keys){const [p,i]=split(k);if(sizes[p]===undefined||i*PAGE>=sizes[p])continue;if(!store.has(p,i)){missing++;missingBytes+=pageBytes(p,i);}}return {missing,missingBytes};}

// Download the missing pages of keys: consecutive pages of a file in one range request (up to 4 MB), 6 in flight.
async function install({keys,want,meta}){
 // Reopened with this want list pinned, so pages of this install are never evicted for each other.
 pauseAsked=false;if(want)close();await open(want);
 if(want)await writeInstalled({...(meta||{}),want,complete:false});
 const todo=[];for(const k of keys){const [p,i]=split(k);if(sizes[p]===undefined||i*PAGE>=sizes[p]||store.has(p,i))continue;todo.push([p,i]);}
 todo.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);
 const runs=[];for(const [p,i] of todo){const r=runs[runs.length-1];if(r&&r.path===p&&r.to===i-1&&r.to-r.from<3)r.to=i;else runs.push({path:p,from:i,to:i});}
 const total=todo.reduce((n,[p,i])=>n+pageBytes(p,i),0);let done=0,next=0,quotaHit=false,failed=0;const t0=performance.now();let last=0;
 const tell=force=>{const now=performance.now();if(!force&&now-last<250)return;last=now;post({type:'progress',done,total,pages:todo.length,ms:now-t0,file:runs[Math.min(next,runs.length-1)]?.path||''});};
 tell(true);
 const one=async r=>{const start=r.from*PAGE,end=Math.min(sizes[r.path],(r.to+1)*PAGE);
  for(let attempt=0;;attempt++){
   try{const res=await fetch(new URL('raw-files/'+r.path,base),{headers:{Range:'bytes='+start+'-'+(end-1)},cache:'no-store'});
    if(res.status!==206&&res.status!==200)throw Error('HTTP '+res.status);
    let bytes=new Uint8Array(await res.arrayBuffer());if(res.status===200){if(bytes.length!==sizes[r.path])throw Error('size '+bytes.length+' != '+sizes[r.path]);bytes=bytes.subarray(start,end);}
    if(bytes.length!==end-start)throw Error('short range '+bytes.length+'/'+(end-start));
    // The size matches files.json; the ETag is remembered so a later change of the file on the server drops its pages.
    const tag=res.headers.get('ETag');if(tag)store.etag(r.path,tag);
    for(let i=r.from;i<=r.to;i++){const ok=store.put(r.path,i,bytes.subarray((i-r.from)*PAGE,Math.min(bytes.length,(i-r.from+1)*PAGE)));
     if(!ok){if(!store.stats().writable||store.stats().pages*PAGE>=store.stats().maxBytes){quotaHit=true;return;}}else done+=pageBytes(r.path,i);}
    tell();return;}
   catch(e){if(attempt>=3||pauseAsked){failed++;post({type:'log',line:'[install] '+r.path+' '+start+': '+(e&&e.message||e)});return;}await new Promise(res=>setTimeout(res,500*(attempt+1)));}}};
 await new Promise(resolve=>{let inFlight=0;
  const pump=()=>{while(!pauseAsked&&!quotaHit&&next<runs.length&&inFlight<6){const r=runs[next++];inFlight++;one(r).finally(()=>{inFlight--;pump();});}
   if(inFlight===0&&(pauseAsked||quotaHit||next>=runs.length))resolve();};
  pump();});
 store.flush();tell(true);
 const left=missingOf(want||keys);
 if(want)await writeInstalled({...(meta||{}),want,complete:left.missing===0});
 const st=store.stats(),q=await quota();
 if(quotaHit)return post({type:'error',code:'quota',done,total,...left,stats:st,quota:q.quota||0,usage:q.usage||0});
 if(pauseAsked)return post({type:'paused',done,total,...left,stats:st});
 if(failed||left.missing&&missingOf(keys).missing)return post({type:'error',code:'network',failed,done,total,...left,stats:st});
 post({type:'done',done,total,ms:Math.round(performance.now()-t0),...left,stats:st});}

// Check files: every page there, and every file still the server's copy (HEAD, ETag; a changed file is dropped).
async function check({keys}){
 await open();const files=[...new Set(keys.map(k=>split(k)[0]))].filter(p=>sizes[p]!==undefined);let changed=0,headFailed=0;const queue=[...files];
 await Promise.all(Array.from({length:6},async()=>{while(queue.length){const p=queue.pop();
  try{const r=await fetch(new URL('raw-files/'+p,base),{method:'HEAD',cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
   const len=Number(r.headers.get('Content-Length'));if(len&&len!==sizes[p])post({type:'log',line:'[check] '+p+' size '+len+' != '+sizes[p]});
   const tag=r.headers.get('ETag');if(tag&&store.etag(p,tag))changed++;}catch{headFailed++;}}}));
 store.flush();post({type:'checked',...missingOf(keys),changed,headFailed,files:files.length,stats:store.stats()});}

self.onmessage=async({data:m})=>{
 if(m.sizes)sizes=m.sizes;if(m.base)base=m.base;
 try{
  if(m.cmd==='pause'){pauseAsked=true;return;}
  if(running){await running.catch(()=>{});}
  const job=(async()=>{
   if(m.cmd==='status'){await open();const d=await dir();post({type:'status',...missingOf(m.keys||[]),stats:store.stats(),installed:await readInstalled(d)});}
   else if(m.cmd==='install')await install(m);
   else if(m.cmd==='check')await check(m);
   else if(m.cmd==='forget'){await writeInstalled({...(m.meta||{}),want:m.want||[],complete:true});close();post({type:'forgotten'});}
   else if(m.cmd==='remove'){close();const root=await navigator.storage.getDirectory();try{await root.removeEntry(DIR,{recursive:true});}catch(e){if(e?.name!=='NotFoundError')throw e;}post({type:'removed'});}
   else if(m.cmd==='close'){close();post({type:'closed'});}})();
  running=job;await job;}
 catch(e){post({type:'error',code:e&&e.code||'failed',message:String(e&&e.message||e)});}
 finally{running=null;}};
