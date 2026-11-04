// Persistent page store: game-file pages kept in the browser between starts (Origin Private File System).
// The engine reads files synchronously, so the store uses FileSystemSyncAccessHandle (workers only; opened
// asynchronously before the engine starts, then every read and write is synchronous). Layout: one pack file of fixed
// 1 MiB slots (pages.bin) and an index (index.json: which game-file page is in which slot, with the file's size and
// ETag). A page is used only when the file still has the size in files.json and, once the server's ETag for the file
// is seen again, the same ETag; anything else is dropped. Least recently used pages go first when the store is full
// (limit from the browser quota), and quota errors just stop writing: the game then reads from the network as before.
// Installed game files (phones, launcher/offline-files.mjs): installed.json next to the index lists the pages the player
// chose to keep ("want", 'path#page'); those pages are pinned (never evicted to make room) and the limit grows to hold
// them. The page bytes stay in the same pack file, so the engine reads installed files exactly like cached ones.
const FORMAT=1;
export const INSTALLED_FILE='installed.json';
const enc=new TextEncoder(),dec=new TextDecoder();

// handles: {data,index}, objects with the FileSystemSyncAccessHandle methods read/write/getSize/truncate/flush/close.
// sizes: game-file sizes (files.json + files-extra.json); pages of files not listed or of another size are dropped.
// pinned: Set of 'path#page' keys that eviction leaves alone (installed files).
export function createPageStore(handles,{pageSize=1<<20,maxBytes=4*2**30,sizes={},log=()=>{},pinned=null}={}){
 const {data,index}=handles;
 const slots=[];const bySlot=k=>slots[k];const keys=new Map();const free=[];const files={};let gen=0,dirty=0,writable=true;const fresh=new Set();
 const stats={hits:0,readBytes:0,writes:0,writtenBytes:0,dropped:0,evicted:0,writeErrors:0};
 let maxSlots=Math.max(1,Math.floor(maxBytes/pageSize));
 // Load and check the index.
 try{const n=index.getSize();if(n>0){const buf=new Uint8Array(n);index.read(buf,{at:0});const j=JSON.parse(dec.decode(buf));
   if(j.format===FORMAT&&j.pageSize===pageSize){Object.assign(files,j.files||{});gen=j.gen||0;const dataSize=data.getSize();
    for(const [path,f] of Object.entries(files))if(sizes[path]!==f.size){delete files[path];}
    (j.slots||[]).forEach((e,slot)=>{if(!e){free.push(slot);slots[slot]=null;return;}const [path,page,len,g]=e;
     const ok=files[path]&&len>0&&len<=pageSize&&page*pageSize+len<=files[path].size&&slot*pageSize+len<=dataSize;
     if(ok){slots[slot]={path,page,len,gen:g};keys.set(path+'#'+page,slot);}else{slots[slot]=null;free.push(slot);stats.dropped++;}});
    if(stats.dropped)dirty++;}
   else log('[store] index format changed, starting empty');}}
 catch(e){log('[store] index unreadable, starting empty: '+e.message);slots.length=0;keys.clear();free.length=0;for(const k in files)delete files[k];}
 const serialize=()=>enc.encode(JSON.stringify({format:FORMAT,pageSize,gen,files,slots:slots.map(s=>s?[s.path,s.page,s.len,s.gen]:0)}));
 function flush(){if(!dirty)return;try{data.flush();const b=serialize();index.truncate(0);index.write(b,{at:0});index.flush();dirty=0;}catch(e){stats.writeErrors++;log('[store] index write failed: '+e.message);}}
 const release=slot=>{const s=slots[slot];if(!s)return;keys.delete(s.path+'#'+s.page);slots[slot]=null;free.push(slot);dirty++;};
 // Free the least recently used eighth (at least 16 slots) and save the index before any of them is overwritten, so a
 // crash never leaves the index pointing at another page's bytes.
 function evict(){const used=[];slots.forEach((s,k)=>{if(s&&!(pinned&&pinned.has(s.path+'#'+s.page)))used.push(k);});if(!used.length)return false;used.sort((a,b)=>slots[a].gen-slots[b].gen);
  const n=Math.min(used.length,Math.max(16,used.length>>3));for(let i=0;i<n;i++)release(used[i]);stats.evicted+=n;flush();return true;}
 function allocate(){if(free.length)return free.pop();if(slots.length<maxSlots){slots.push(null);return slots.length-1;}return evict()?free.pop():-1;}
 function dropFile(path){let n=0;for(const [k,slot] of keys)if(slots[slot].path===path){release(slot);n++;}delete files[path];stats.dropped+=n;if(n)flush();return n;}
 return {
  pageSize,
  has:(path,page)=>keys.has(path+'#'+page),
  // Saved by an earlier start (not downloaded in this one): what the launcher shows as loaded from the browser.
  earlier:(path,page)=>keys.has(path+'#'+page)&&!fresh.has(path+'#'+page),
  // Page bytes, or null when not stored.
  get(path,page){const slot=keys.get(path+'#'+page);if(slot===undefined)return null;const s=slots[slot];const out=new Uint8Array(s.len);
   try{const n=data.read(out,{at:slot*pageSize});if(n!==s.len)throw Error('short read '+n+'/'+s.len);}catch(e){log('[store] read failed '+path+'#'+page+': '+e.message);release(slot);return null;}
   s.gen=++gen;stats.hits++;stats.readBytes+=s.len;return out;},
  // Store a page (bytes may be a view of a shared buffer; it is copied by the write). False when the store is full.
  put(path,page,bytes){if(!writable||sizes[path]===undefined)return false;const key=path+'#'+page;if(keys.has(key))return true;
   if(!files[path])files[path]={size:sizes[path]};
   const slot=allocate();if(slot<0)return false;
   try{const n=data.write(bytes,{at:slot*pageSize});if(n!==bytes.length)throw Error('short write '+n+'/'+bytes.length);}
   catch(e){stats.writeErrors++;free.push(slot);
    // Quota: keep what fits (the store shrinks to its current size) and stop writing if even that fails.
    if(e&&e.name==='QuotaExceededError'){maxSlots=Math.max(0,slots.filter(Boolean).length);log('[store] browser quota reached at '+Math.round(maxSlots*pageSize/1048576)+' MB');if(!maxSlots||!evict())writable=false;}
    else{log('[store] write failed: '+(e&&e.message));writable=false;}return false;}
   slots[slot]={path,page,len:bytes.length,gen:++gen};keys.set(key,slot);fresh.add(key);stats.writes++;stats.writtenBytes+=bytes.length;if(++dirty>=16)flush();return true;},
  // The server's ETag of a file: pages saved under another ETag are from an older copy of the file and are dropped.
  etag(path,tag){if(!tag||sizes[path]===undefined)return 0;const f=files[path];if(f&&f.etag&&f.etag!==tag){const n=dropFile(path);log('[store] '+path+' changed on the server, dropped '+n+' pages');files[path]={size:sizes[path],etag:tag};dirty++;return n;}
   if(f&&!f.etag){f.etag=tag;dirty++;}else if(!f){files[path]={size:sizes[path],etag:tag};dirty++;}return 0;},
  flush,
  close(){flush();try{data.close();index.close();}catch{}},
  stats:()=>({...stats,pages:keys.size,bytes:[...keys.values()].reduce((n,k)=>n+slots[k].len,0),maxBytes:maxSlots*pageSize,writable})};
}

// Open the store in this worker's origin private file system. Null when not available: no OPFS (old browsers, some
// private windows), the store is open in another tab (sync handles are exclusive), or handles are not synchronous.
// maxBytes: a fixed limit instead of the one from the quota (the installer passes what the browser allows); pinned:
// keys to keep (default: the "want" list of installed.json).
export async function readInstalled(d){try{const f=await (await d.getFileHandle(INSTALLED_FILE)).getFile();if(!f.size)return null;const j=JSON.parse(await f.text());return j&&j.format===1&&Array.isArray(j.want)?j:null;}catch{return null;}}
export async function openPageStore({pageSize=1<<20,sizes={},log=()=>{},dir='aac-pages',maxBytes:fixedMax=0,pinned=null}={}){
 const opened=[];
 try{
  if(!globalThis.navigator?.storage?.getDirectory||typeof FileSystemFileHandle==='undefined'||!FileSystemFileHandle.prototype.createSyncAccessHandle)return null;
  const root=await navigator.storage.getDirectory();const d=await root.getDirectoryHandle(dir,{create:true});
  // A reload (Exit, Disconnect) starts the next worker while the old one is still being torn down and holds the
  // handles for a moment: retry for ~3 s before giving up (then this start runs without the store).
  const open=async name=>{const f=await d.getFileHandle(name,{create:true});for(let attempt=0;;attempt++){try{const h=await f.createSyncAccessHandle();opened.push(h);return h;}
   catch(e){if(e&&e.name==='NoModificationAllowedError'&&attempt<15){await new Promise(r=>setTimeout(r,200));continue;}throw e;}}};
  const data=await open('pages.bin'),index=await open('index.json');
  if(typeof data.getSize()!=='number')throw Error('asynchronous access handles');
  // Use up to half of what the browser allows this site (at most 6 GB: the whole game is 4.4 GB), minus what other
  // site data (Cache Storage, IndexedDB) already takes.
  let maxBytes=2<<30,room=0;try{const e=await navigator.storage.estimate();if(e&&e.quota){const mine=data.getSize()+index.getSize();const other=Math.max(0,(e.usage||0)-mine);maxBytes=Math.min(6*2**30,Math.max(256<<20,e.quota*0.5-other));room=e.quota*0.95-other;}}catch{}
  // Installed files: their pages are pinned and the limit holds all of them plus 256 MB of ordinary cache (within the quota).
  if(!pinned){const inst=await readInstalled(d);if(inst){pinned=new Set(inst.want);log('[store] installed files: '+pinned.size+' pages pinned');}}
  if(pinned&&pinned.size)maxBytes=Math.max(maxBytes,Math.min(room>0?room:Infinity,(pinned.size*pageSize)+(256<<20)));
  if(fixedMax)maxBytes=fixedMax;
  return createPageStore({data,index},{pageSize,maxBytes,sizes,log,pinned});
 }catch(e){for(const h of opened)try{h.close();}catch{}log('[store] browser storage not available: '+(e&&e.message||e));return null;}
}
