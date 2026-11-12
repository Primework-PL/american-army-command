// Game files on disk: the raw files the browser version fetches from <origin>/raw-files/ are installed into a local
// folder once and then served from there (see protocol.js). The browser version keeps its own OPFS cache.
//
// Layout of the install folder:
//   <dir>/aao285-install.json   index: {format, origin, files:{path:{size,etag,at}}, partial:{path:{size,etag,done:[chunk]}}}
//   <dir>/<path>                 installed files (same relative paths as under raw-files/)
//   <dir>/<path>.part            a file still downloading (sparse, final size), chunks listed in index.partial
// Sizes come from <origin>/files.json (+ files-extra.json); a file is served from disk only while its size matches.
const EventEmitter=require('events');const fs=require('fs');const fsp=fs.promises;const path=require('path');

const INDEX='aao285-install.json';const CHUNK=8*1024*1024;const PARALLEL=8;const MARGIN=256*1024*1024;
// The player's own settings: installed once from the server, then written by the game (and by the launcher before a
// native start: the player name). Kept as they are by Check files and the startup check, never downloaded again.
// the player's own ini files: rewritten by the game and the launcher, never checked against the server or re-downloaded
const LOCAL_CONFIG=new Set(['System/User.ini','System/ArmyOps.ini']);
// Files the launcher swaps between server copies (sound-system.js: System/DefOpenAL32.dll is the classic or the new
// sound library): installed while the file on disk has the size of one of those copies.
const {ALT}=require('./sound-system');

class GameFiles extends EventEmitter{
 constructor({dir,origin,fetch,preloadDir,log}){
  super();this.dir=dir;this.origin=origin;this.fetch=fetch;this.preloadDir=preloadDir;this.log=log||(()=>{});
  this.sizes=null;this.index=this._readIndex();
  // Files compared with the server in this run (startup check, fresh downloads). Only these are served from disk, so
  // the app can never run other game data than play.aao285.gg serves right now (cross-play with the browser).
  this.checked=new Set();this.state='idle';this.job=null;this.aborts=new Set();this.lastError='';
 }
 // ---------- index ----------
 _readIndex(){
  try{const x=JSON.parse(fs.readFileSync(path.join(this.dir,INDEX),'utf8'));if(x&&x.format===1)return {files:{},partial:{},missing:{},...x};}catch{}
  return {format:1,origin:this.origin,files:{},partial:{},missing:{}};
 }
 _saveIndex(){
  try{fs.mkdirSync(this.dir,{recursive:true});const f=path.join(this.dir,INDEX);fs.writeFileSync(f+'.tmp',JSON.stringify(this.index));fs.renameSync(f+'.tmp',f);}
  catch(e){this.log('index save failed',e);}
 }
 _saveSoon(){if(this._t)return;this._t=setTimeout(()=>{this._t=null;this._saveIndex();},1500);}
 setDir(dir){if(this.state==='running')throw Error('Pause the download first');this.dir=dir;this.index=this._readIndex();this.checked.clear();this.emit('changed');this.checkInstalled().catch(()=>{});}
 // ---------- manifest ----------
 async loadManifest(){
  const sizes={};
  for(const name of ['files.json','files-extra.json']){
   try{const r=await this.fetch(new URL(name,this.origin).href,{cache:'no-cache'});if(r.ok){Object.assign(sizes,await r.json());
     // the game files' version shown in Game Files: the date files.json last changed on the server (YYYY.MM.DD)
     if(name==='files.json'){const lm=Date.parse(r.headers.get('last-modified')||'');if(lm)this.version=new Date(lm).toISOString().slice(0,10).replace(/-/g,'.');}}
    else if(name==='files.json')throw Error('HTTP '+r.status);}
   catch(e){if(name==='files.json'){this.log('files.json not loaded',String(e));throw e;}}
  }
  this.sizes=sizes;return sizes;
 }
 // ---------- serving ----------
 safePath(rel){
  const clean=path.posix.normalize(String(rel).replace(/\\/g,'/'));
  if(!clean||clean.startsWith('..')||path.posix.isAbsolute(clean)||clean.includes('\0'))return null;
  const full=path.join(this.dir,...clean.split('/'));return full.startsWith(path.resolve(this.dir)+path.sep)?full:null;
 }
 // The local copy of raw-files/<rel>, or null when it is not installed (or the server now has another size).
 lookup(rel,{unchecked=false}={}){
  const e=this.index.files[rel];if(!e)return null;
  if(LOCAL_CONFIG.has(rel)){const file=this.safePath(rel);try{const st=fs.statSync(file);return {file,size:st.size,etag:''};}catch{return null;}}
  if(!unchecked&&!this.checked.has(rel))return null;
  if(this.sizes&&this.sizes[rel]!==undefined&&this.sizes[rel]!==e.size)return null;
  const file=this.safePath(rel);if(!file)return null;
  let size;try{size=fs.statSync(file).size;}catch{return null;}
  if(size!==e.size){if(this.sizes&&(ALT[rel]||[]).some(a=>this.sizes[a]===size))return {file,size,etag:''};return null;}
  return {file,size:e.size,etag:e.etag||''};
 }
 // ---------- packs ----------
 _preload(name){
  try{const j=JSON.parse(fs.readFileSync(path.join(this.preloadDir,name+'.json'),'utf8'));return [...new Set((j.pages||[]).map(p=>String(p).split('#')[0]))];}catch{return null;}
 }
 packs(){
  const sizes=this.sizes||{};const all=Object.keys(sizes);const start=this._preload('_start')||[];
  let maps=[];try{maps=fs.readdirSync(this.preloadDir).filter(f=>f.endsWith('.json')&&f!=='_start.json').map(f=>f.slice(0,-5)).sort();}catch{}
  const pack=(id,name,files)=>{files=files.filter(f=>sizes[f]!==undefined);let total=0,have=0;
   for(const f of files){total+=sizes[f];if(this.lookup(f,{unchecked:true}))have+=sizes[f];}
   return {id,name,files:files.length,total,installed:have};};
  const out=[pack('full','All game files (every map, recommended)',all),pack('core','Base files (menus and training start)',start)];
  for(const m of maps){const files=this._preload(m);if(files)out.push(pack('map:'+m,m.replace(/_/g,' '),[...new Set([...start,...files])]));}
  return out;
 }
 filesFor(packIds){
  const sizes=this.sizes||{};const set=new Set();
  for(const id of packIds){
   if(id==='full')Object.keys(sizes).forEach(f=>set.add(f));
   else if(id==='core')(this._preload('_start')||[]).forEach(f=>set.add(f));
   else if(id.startsWith('map:')){(this._preload('_start')||[]).forEach(f=>set.add(f));(this._preload(id.slice(4))||[]).forEach(f=>set.add(f));}
  }
  return [...set].filter(f=>sizes[f]!==undefined);
 }
 summary(){
  let files=0,bytes=0;for(const [rel,e] of Object.entries(this.index.files)){if(this.lookup(rel,{unchecked:true})){files++;bytes+=e.size;}}
  const total=this.sizes?Object.values(this.sizes).reduce((a,b)=>a+b,0):0;
  const r=this.ready();
  return {dir:this.dir,origin:this.origin,files,bytes,total,state:this.state,error:this.lastError,progress:this.progress||null,
   version:this.version||'',partial:Object.keys(this.index.partial||{}).length,
   ready:r.ready,need:r.need,needFiles:r.files,missing:Object.keys(this.index.missing||{}).length};
 }
 // Files files.json lists but the server answers 404 for (not uploaded there). They are skipped (the browser version
 // can't load them either) and don't count against "every file installed"; Check files and every install try them again.
 _isMissing(rel){const m=this.index.missing||{};return m[rel]!==undefined&&this.sizes&&m[rel]===this.sizes[rel];}
 // The play gate of the desktop app: every file the server has is installed.
 ready(){
  if(!this.sizes)return {ready:false,need:null,files:null};
  let need=0,files=0;for(const [rel,size] of Object.entries(this.sizes)){if(this._isMissing(rel)||this.lookup(rel,{unchecked:true}))continue;need+=size;files++;}
  return {ready:files===0,need,files};
 }
 async freeSpace(){
  let d=this.dir;while(!fs.existsSync(d)&&path.dirname(d)!==d)d=path.dirname(d);
  try{const s=await fsp.statfs(d);return s.bavail*s.bsize;}catch{return null;}
 }
 // ---------- install ----------
 // Install runs one at a time: Resume right after Pause waits until the paused run has stopped its workers, so two
 // runs never write the same .part files or finish a file twice (audit 4 Nov).
 install(packIds){if(this.state==='running')return this._run;const prev=this._run;
  const run=this._run=(async()=>{if(prev)await prev.catch(()=>{});if(this.state==='running')return;return this._install(packIds);})();return run;}
 async _install(packIds){
  if(this.state==='running')return;
  if(!this.sizes)await this.loadManifest();
  this.index.missing={};// tried again on every install
  const files=this.filesFor(packIds).filter(f=>!this.lookup(f,{unchecked:true}));
  this.lastPacks=packIds;this.lastError='';
  let need=0,total=0,done=0;
  for(const f of files){const size=this.sizes[f];total+=size;const p=this.index.partial[f];
   const had=p&&p.size===size?p.done.reduce((a,i)=>a+Math.min(CHUNK,size-i*CHUNK),0):0;done+=had;need+=size-had;}
  const free=await this.freeSpace();
  if(free!==null&&need+MARGIN>free){this.lastError=`Not enough disk space: ${gb(need)} needed, ${gb(free)} free in ${this.dir}`;this.state='idle';this.emit('progress',this.summary());throw Error(this.lastError);}
  fs.mkdirSync(this.dir,{recursive:true});
  this.state='running';const job=this.job={files,total,done,started:Date.now(),window:[],current:''};
  this.progress={total,done,files:files.length,filesDone:0,speed:0,eta:null,current:''};this._tick(true);
  // Chunk jobs over all files, PARALLEL requests at a time.
  const queue=[];for(const f of files){const size=this.sizes[f];const n=Math.max(1,Math.ceil(size/CHUNK));const p=this.index.partial[f];const had=p&&p.size===size?p.done:[];
   for(let i=0;i<n;i++)if(!had.includes(i))queue.push({f,i,size,n});}
  const left=new Map(files.map(f=>{const p=this.index.partial[f];return [f,Math.max(1,Math.ceil(this.sizes[f]/CHUNK))-(p&&p.size===this.sizes[f]?p.done.length:0)];}));
  // Files whose chunks were all downloaded before (an interrupted rename) are finished at once.
  for(const [f,k] of left)if(k<=0)await this._finish(f);
  let failed=null;
  const worker=async()=>{while(queue.length&&this.state==='running'&&!failed){const c=queue.shift();
   try{const counted=await this._chunk(c);job.current=c.f;if(counted&&left.set(c.f,left.get(c.f)-1).get(c.f)===0)await this._finish(c.f);}
   catch(e){if(this.state!=='running')break;
    if(e.missing){left.delete(c.f);this._missing(c.f);for(let k=queue.length-1;k>=0;k--)if(queue[k].f===c.f)queue.splice(k,1);continue;}
    if(e.restart){queue.push(...Array.from({length:c.n},(_,i)=>({...c,i})).filter(x=>!queue.some(q=>q.f===x.f&&q.i===x.i)));left.set(c.f,c.n);continue;}
    c.tries=(c.tries||0)+1;if(c.tries<5){await sleep(1000*c.tries);queue.unshift(c);continue;}failed=e;}}};
  await Promise.all(Array.from({length:PARALLEL},worker));
  this._saveIndex();
  const miss=Object.keys(this.index.missing).length;if(miss)this.log('not on the server (skipped)',miss,'files, e.g.',Object.keys(this.index.missing).slice(0,5).join(', '));
  if(failed){this.state='idle';this.lastError='Download failed: '+(failed.message||failed);this.log(this.lastError);}
  else if(this.state==='running'){this.state='idle';this.progress.done=this.progress.total;this.log('install complete',files.length-miss,'files');}
  this.job=null;this._tick(true);this.emit('changed');
 }
 pause(){if(this.state!=='running')return;this.state='paused';for(const a of this.aborts)a.abort();this._saveIndex();this._tick(true);}
 resume(){if(this.state==='running')return;return this.install(this.lastPacks||['full']);}
 _partial(f,size){
  let p=this.index.partial[f];if(p&&!fs.existsSync(this.safePath(f)+'.part'))p=null;
  if(!p||p.size!==size){p=this.index.partial[f]={size,etag:'',done:[]};
   const part=this.safePath(f)+'.part';fs.mkdirSync(path.dirname(part),{recursive:true});const fd=fs.openSync(part,'w');fs.ftruncateSync(fd,size);fs.closeSync(fd);}
  return p;
 }
 async _chunk({f,i,size}){
  const start=i*CHUNK,end=Math.min(size,start+CHUNK);const p=this._partial(f,size);const abort=new AbortController();this.aborts.add(abort);
  try{
   const whole=start===0&&end===size;
   const r=await this.fetch(new URL('raw-files/'+f.split('/').map(encodeURIComponent).join('/'),this.origin).href,{headers:whole?{}:{Range:`bytes=${start}-${end-1}`},signal:abort.signal,cache:'no-store'});
   if(r.status===404||r.status===410){const e=Error(`HTTP ${r.status} for ${f}`);e.missing=true;throw e;}
   if(!(r.status===206||(r.status===200&&whole)))throw Error(`HTTP ${r.status} for ${f}`);
   const etag=r.headers.get('etag')||'';
   if(p.etag&&etag&&p.etag!==etag){delete this.index.partial[f];this._partial(f,size).etag=etag;const e=Error('changed on server');e.restart=true;throw e;}
   if(etag)p.etag=etag;
   const buf=Buffer.from(await r.arrayBuffer());if(buf.length!==end-start)throw Error(`short read for ${f}: ${buf.length}/${end-start}`);
   const fh=await fsp.open(this.safePath(f)+'.part','r+');try{await fh.write(buf,0,buf.length,start);}finally{await fh.close();}
   this.job.done+=buf.length;this.job.window.push([Date.now(),buf.length]);this._tick();
   if(this.index.partial[f]!==p)return false;p.done.push(i);this._saveSoon();return true;
  }finally{this.aborts.delete(abort);}
 }
 // A file the server does not have: drop its partial download and take its bytes out of the progress total.
 _missing(f){
  const size=this.sizes[f];const p=this.index.partial[f];
  const had=p&&p.size===size?p.done.reduce((a,i)=>a+Math.min(CHUNK,size-i*CHUNK),0):0;
  delete this.index.partial[f];try{fs.unlinkSync(this.safePath(f)+'.part');}catch{}
  // Several chunks of one file can answer 404; the bytes leave the total only once.
  if(this.index.missing[f]!==undefined)return;
  this.index.missing[f]=size;if(this.job){this.job.total-=size;this.job.done-=had;}
  if(this.progress){this.progress.total=this.job?this.job.total:this.progress.total;this.progress.files--;}this._saveSoon();
 }
 async _finish(f){
  const p=this.index.partial[f];const file=this.safePath(f);const size=this.sizes[f];
  const st=await fsp.stat(file+'.part');if(st.size!==size)throw Error('size mismatch for '+f);
  await fsp.rename(file+'.part',file);delete this.index.partial[f];this.index.files[f]={size,etag:p?.etag||'',at:Date.now()};this.checked.add(f);
  this.progress.filesDone++;this._saveSoon();
 }
 _tick(force){
  const now=Date.now();if(!force&&now-(this._last||0)<250)return;this._last=now;const j=this.job;
  if(j){j.window=j.window.filter(([t])=>now-t<5000);const bytes=j.window.reduce((a,[,b])=>a+b,0);const span=Math.max(1,Math.min(5000,now-j.started))/1000;
   Object.assign(this.progress,{done:j.done,speed:bytes/span,current:j.current,eta:bytes?(j.total-j.done)/(bytes/span):null});}
  this.emit('progress',this.summary());
 }
 // ---------- maintenance ----------
 // Compares every installed file with the server (HEAD: size and ETag); changed files are dropped and download again.
 async verify(onStep){
  if(this.state==='running')throw Error('Pause the download first');
  if(!this.sizes)await this.loadManifest();
  const list=Object.entries(this.index.files);let bad=0,i=0;
  const work=[...list];await Promise.all(Array.from({length:8},async()=>{while(work.length){const [rel,e]=work.pop();i++;
   if(LOCAL_CONFIG.has(rel)){if(this.lookup(rel))this.checked.add(rel);onStep&&onStep(i,list.length);continue;}
   let ok=this.sizes[rel]===e.size&&!!this.lookup(rel,{unchecked:true});
   let reached=false;
   if(ok){try{const r=await this.fetch(new URL('raw-files/'+rel.split('/').map(encodeURIComponent).join('/'),this.origin).href,{method:'HEAD',cache:'no-store'});
    const len=Number(r.headers.get('content-length'));const et=r.headers.get('etag')||'';
    reached=r.ok;if(r.ok&&((len&&len!==e.size)||(et&&e.etag&&et!==e.etag)))ok=false;}catch{}}
   if(!ok){bad++;this.checked.delete(rel);delete this.index.files[rel];try{fs.unlinkSync(this.safePath(rel));}catch{}}
   else if(reached)this.checked.add(rel);
   onStep&&onStep(i,list.length);}}));
  // Files the server did not have: still missing? (A file uploaded since then is no longer skipped.)
  const miss=Object.keys(this.index.missing||{});
  await Promise.all(Array.from({length:8},async()=>{while(miss.length){const rel=miss.pop();
   try{const r=await this.fetch(new URL('raw-files/'+rel.split('/').map(encodeURIComponent).join('/'),this.origin).href,{method:'HEAD',cache:'no-store'});
    if(r.status!==404&&r.status!==410)delete this.index.missing[rel];}catch{}}}));
  this._saveIndex();this.emit('changed');return {checked:list.length,changed:bad};
 }
 // Startup check (same as verify): until it answers, files come from the server, never from a possibly old copy.
 async checkInstalled(){if(this.state==='running'||!Object.keys(this.index.files).length)return {checked:0,changed:0};return this.verify();}
 async removeAll(){
  if(this.state==='running')this.pause();
  for(const rel of [...Object.keys(this.index.files),...Object.keys(this.index.partial)]){const f=this.safePath(rel);if(!f)continue;
   for(const x of [f,f+'.part'])try{fs.unlinkSync(x);}catch{}}
  this.index={format:1,origin:this.origin,files:{},partial:{},missing:{}};this.checked.clear();this._saveIndex();this.emit('changed');
 }
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const gb=b=>(b/1e9).toFixed(2)+' GB';
module.exports={GameFiles,CHUNK};
