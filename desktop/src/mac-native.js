// The original game on Apple silicon Macs (owner, 4 Nov: players never install Wine). The launcher downloads its own
// tested runtime together with the game files and starts ArmyOps.exe through it, the same flow as on Windows
// (native-game.js: ini files, User.ini name, aao285-run.exe LAN mode, launch card, ArmyOps.log watcher).
//
// Runtime package (desktop/mac-runtime, docs/MAC-WINE-TEST.md "Step 4"): wine-devel 11.21 (x86_64, runs under
// Rosetta 2) without gecko, an x86_64 KosmicKrisp Vulkan driver, DXVK 2.6.2 d3d9.dll, wine-mono, licences.
//   latest.json: macRuntime (URL), macRuntimeVersion, macRuntimeSha256 (+ macRuntimeSize)
//   <userData>/runtime/<version>/        the unpacked package (runtime.json, MANIFEST.sha256, wine/, vulkan/, dxvk/)
//   <userData>/runtime/current.json      {version} of the installed one
//   <userData>/wine-prefix/              our own Wine prefix (WoW64, Windows XP), made on the first start
// Intel Macs and other systems: supported() is false and the built-in browser engine stays.
const EventEmitter=require('events');const fs=require('fs');const fsp=fs.promises;const path=require('path');const crypto=require('crypto');
const {spawn,execFile}=require('child_process');

const run=(cmd,args,opts={})=>new Promise(res=>execFile(cmd,args,{maxBuffer:8<<20,...opts},(e,out,err)=>res({code:e?(typeof e.code==='number'?e.code:1):0,out:String(out||''),err:String(err||'')})));
const sha256File=file=>new Promise((res,rej)=>{const h=crypto.createHash('sha256');fs.createReadStream(file).on('data',d=>h.update(d)).on('error',rej).on('end',()=>res(h.digest('hex')));});
const VER_RE=/^[0-9A-Za-z.\-]{1,32}$/;
// Only https, or a loopback http server (dev: --mac-runtime-feed=http://127.0.0.1:.../latest.json)
const okUrl=u=>{try{const x=new URL(u);return x.protocol==='https:'||(x.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(x.hostname));}catch{return false;}};

class MacRuntime extends EventEmitter{
 constructor({userData,feed,fetch,log,getEngine}){
  super();this.base=path.join(userData,'runtime');this.prefix=path.join(userData,'wine-prefix');this.logs=path.join(userData,'logs');
  this.feed=feed;this.fetch=fetch;this.log=log||(()=>{});this.getEngine=getEngine||(()=>'');
  this.state='idle';this.error='';this.progress=null;this.wanted=null;this.abort=null;this.rosettaOk=null;
 }
 // Apple silicon: an arm64 app, or the x64 app under Rosetta
 supported(){if(process.platform!=='darwin')return false;if(process.arch==='arm64')return true;try{return !!require('electron').app.runningUnderARM64Translation;}catch{return false;}}
 // ---------- installed runtime ----------
 current(){
  try{const c=JSON.parse(fs.readFileSync(path.join(this.base,'current.json'),'utf8'));if(!VER_RE.test(String(c.version)))return null;
   const dir=path.join(this.base,c.version);const rt=JSON.parse(fs.readFileSync(path.join(dir,'runtime.json'),'utf8'));
   if(!fs.existsSync(path.join(dir,rt.wine_bin||'wine/bin/wine')))return null;return {version:c.version,dir,rt};}catch{return null;}
 }
 installed(){return !!this.current();}
 wine(){const c=this.current();return c&&path.join(c.dir,c.rt.wine_bin||'wine/bin/wine');}
 wineserver(){const w=this.wine();return w&&path.join(path.dirname(w),'wineserver');}
 // original game wanted: runtime installed and the player did not pick the built-in engine
 nativeReady(){return this.supported()&&this.installed()&&this.getEngine()!=='builtin';}
 summary(){const c=this.current();return {supported:this.supported(),installed:!!c,version:c?c.version:null,wanted:this.wanted,
  update:!!(c&&this.wanted&&this.wanted.version!==c.version),state:this.state,error:this.error,progress:this.progress,rosetta:this.rosettaOk,
  prefix:fs.existsSync(path.join(this.prefix,'.aao285-prefix.json')),engine:this.getEngine()||'original',dir:c?c.dir:null};}
 _emit(){this.emit('progress',this.summary());}
 // ---------- feed ----------
 async readFeed(){
  const r=await this.fetch(this.feed,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status+' for '+this.feed);const m=await r.json();
  if(!m.macRuntime||!VER_RE.test(String(m.macRuntimeVersion||''))||!/^[0-9a-f]{64}$/i.test(String(m.macRuntimeSha256||'')))throw Error('no Mac runtime in '+this.feed);
  if(!okUrl(m.macRuntime))throw Error('Mac runtime URL not allowed: '+m.macRuntime);
  this.wanted={url:String(m.macRuntime),version:String(m.macRuntimeVersion),sha256:String(m.macRuntimeSha256).toLowerCase(),size:Number(m.macRuntimeSize)||null};
  return this.wanted;
 }
 // ---------- Rosetta 2 (the runtime is x86_64) ----------
 async rosetta(){const r=await run('/usr/bin/arch',['-x86_64','/usr/bin/true']);this.rosettaOk=r.code===0;return this.rosettaOk;}
 // only after the player clicked "Install Rosetta": Apple's installer (macOS asks for the licence / password itself)
 async installRosetta(){this.log('mac runtime: installing Rosetta 2');const r=await run('/usr/sbin/softwareupdate',['--install-rosetta','--agree-to-license'],{timeout:15*60*1000});
  this.log('softwareupdate',r.code,(r.out+r.err).trim().slice(-400));return {ok:await this.rosetta(),code:r.code,output:(r.out+r.err).trim().slice(-400)};}
 // ---------- download + install ----------
 install(){if(this.state==='downloading'||this.state==='extracting'||this.state==='verifying')return this._job;return this._job=this._install().catch(e=>{
  if(this.state!=='paused'){this.state='error';this.error=String(e.message||e);this.log('mac runtime install failed',this.error);}this._emit();});}
 pause(){if(this.state!=='downloading')return;this.state='paused';this.abort?.abort();this._emit();}
 async _install(){
  if(!this.supported())throw Error('Mac runtime: Apple silicon only');
  const w=await this.readFeed();const c=this.current();if(c&&c.version===w.version){this.state='idle';this.error='';this._emit();return true;}
  fs.mkdirSync(this.base,{recursive:true});const name=path.basename(new URL(w.url).pathname).replace(/[^\w.\-]/g,'_');const part=path.join(this.base,name+'.part');
  this.error='';this.state='downloading';
  // resume: the .part keeps what came before (also across app restarts); a .part of another version is dropped
  const meta=part+'.json';let have=0;try{const m=JSON.parse(fs.readFileSync(meta,'utf8'));if(m.sha256===w.sha256)have=fs.statSync(part).size;}catch{}
  if(!have){try{fs.unlinkSync(part);}catch{}}fs.writeFileSync(meta,JSON.stringify({sha256:w.sha256,version:w.version}));
  this.abort=new AbortController();const t0=Date.now();
  const r=await this.fetch(w.url,{headers:have?{Range:`bytes=${have}-`}:{},signal:this.abort.signal,cache:'no-store'});
  if(r.status===416&&have){/* already complete */}
  else{
   if(!(r.status===200||r.status===206))throw Error('HTTP '+r.status+' for '+w.url);
   if(r.status===200)have=0;// server ignored the range: start again
   const total=have+(Number(r.headers.get('content-length'))||0)||w.size||0;
   const out=fs.createWriteStream(part,{flags:have?'a':'w'});let done=have,last=0;const reader=r.body.getReader();
   try{for(;;){const {value,done:end}=await reader.read();if(end)break;const b=Buffer.from(value);done+=b.length;
    if(!out.write(b))await new Promise(res=>out.once('drain',res));
    if(Date.now()-last>250){last=Date.now();const s=(done-have)/Math.max(.001,(Date.now()-t0)/1000);this.progress={done,total,speed:s,eta:total&&s?(total-done)/s:null};this._emit();}}}
   finally{await new Promise(res=>out.end(res));}
  }
  this.abort=null;this.state='verifying';this.progress={...(this.progress||{}),done:fs.statSync(part).size};this._emit();
  const sum=await sha256File(part);
  if(sum!==w.sha256){fs.unlinkSync(part);fs.unlinkSync(meta);throw Error('SHA-256 of the Mac runtime does not match (got '+sum+'); download it again');}
  this.state='extracting';this._emit();
  const tmp=path.join(this.base,w.version+'.tmp');await fsp.rm(tmp,{recursive:true,force:true});fs.mkdirSync(tmp,{recursive:true});
  const x=await run('/usr/bin/tar',['-xJf',part,'-C',tmp,'--strip-components','1']);if(x.code!==0)throw Error('unpacking failed: '+x.err.slice(0,300));
  const rt=JSON.parse(fs.readFileSync(path.join(tmp,'runtime.json'),'utf8'));if(rt.version!==w.version)throw Error('runtime.json says '+rt.version+', expected '+w.version);
  // downloaded by the app itself: no quarantine flag is expected, removed anyway on our own folder only
  await run('/usr/bin/xattr',['-dr','com.apple.quarantine',tmp]);
  const dest=path.join(this.base,w.version);await fsp.rm(dest,{recursive:true,force:true});fs.renameSync(tmp,dest);
  fs.writeFileSync(path.join(this.base,'current.json'),JSON.stringify({version:w.version,installedAt:new Date().toISOString(),sha256:w.sha256}));
  fs.unlinkSync(part);fs.unlinkSync(meta);
  // older versions go (the prefix stays: it does not depend on the runtime version)
  for(const d of fs.readdirSync(this.base))if(d!==w.version&&d!=='current.json'&&VER_RE.test(d)&&fs.statSync(path.join(this.base,d)).isDirectory())await fsp.rm(path.join(this.base,d),{recursive:true,force:true});
  this.log('mac runtime installed',w.version,'in',Math.round((Date.now()-t0)/1000),'s');
  this.state='idle';this.progress=null;this._emit();this.emit('installed',w.version);return true;
 }
 // Repair: every file against the package's MANIFEST.sha256; anything wrong -> download and unpack again.
 async repair(){
  const c=this.current();if(!c)return this.install();
  this.state='verifying';this.error='';this._emit();
  let bad=0,lines=[];try{lines=fs.readFileSync(path.join(c.dir,'MANIFEST.sha256'),'utf8').split('\n').filter(Boolean);}catch{bad=1;}
  let i=0;for(const l of lines){const sum=l.slice(0,64),rel=l.slice(66);i++;
   let ok=false;try{ok=(await sha256File(path.join(c.dir,rel)))===sum;}catch{}if(!ok){bad++;if(bad<5)this.log('mac runtime: damaged',rel);}
   if(i%200===0){this.progress={done:i,total:lines.length,check:true};this._emit();}}
  this.log('mac runtime repair:',lines.length,'files checked,',bad,'bad');
  // a broken prefix is made again on the next start
  try{fs.unlinkSync(path.join(this.prefix,'.aao285-prefix.json'));}catch{}
  if(bad){fs.unlinkSync(path.join(this.base,'current.json'));await fsp.rm(c.dir,{recursive:true,force:true});this.state='idle';return this.install();}
  this.state='idle';this.progress=null;this._emit();return {checked:lines.length,bad};
 }
 async remove(){await fsp.rm(this.base,{recursive:true,force:true});await fsp.rm(this.prefix,{recursive:true,force:true});this._emit();}
 // ---------- Wine ----------
 env(extra={}){const c=this.current();const icd=path.join(c.dir,c.rt.icd||'vulkan/kosmickrisp_icd.json');
  const cache=path.join(path.dirname(this.base),'dxvk-cache');fs.mkdirSync(cache,{recursive:true});fs.mkdirSync(this.logs,{recursive:true});
  const e={...process.env,...(c.rt.env||{}),WINEPREFIX:this.prefix,VK_DRIVER_FILES:icd,VK_ICD_FILENAMES:icd,
   DXVK_STATE_CACHE_PATH:cache,DXVK_LOG_PATH:this.logs,DXVK_LOG_LEVEL:'warn',...extra};
  if(process.env.AAO285_WINEDEBUG)e.WINEDEBUG=process.env.AAO285_WINEDEBUG;// diagnostics, e.g. +fps
  for(const k of Object.keys(e))if(/^ELECTRON_|^NODE_OPTIONS$/.test(k))delete e[k];return e;}
 winPath(p){return 'Z:'+path.resolve(p).replace(/\//g,'\\');}
 // First start: our own WoW64 prefix in Windows XP mode (about 20-40 s), with wine-mono for aao285-run.exe.
 // wine-gecko is not in the package, so mshtml stays off while the prefix is made (no download prompt).
 async ensurePrefix(onStep){
  const mark=path.join(this.prefix,'.aao285-prefix.json');if(fs.existsSync(mark))return true;
  const wine=this.wine();if(!wine)throw Error('Mac runtime not installed');const t0=Date.now();
  this.log('mac runtime: making the Wine prefix',this.prefix);onStep&&onStep('prefix');
  fs.mkdirSync(this.prefix,{recursive:true});
  const env=this.env({WINEDLLOVERRIDES:'mshtml=d;winemenubuilder.exe=d',WINEDEBUG:'-all'});
  let r=await run(wine,['wineboot','-i'],{env,timeout:300000});if(r.code!==0)throw Error('wineboot failed ('+r.code+'): '+r.err.slice(-300));
  r=await run(wine,['reg','add','HKCU\\Software\\Wine','/v','Version','/d','winxp','/f'],{env,timeout:120000});if(r.code!==0)throw Error('Windows XP mode not set: '+r.err.slice(-300));
  await run(this.wineserver(),['-w'],{env,timeout:120000});
  if(!fs.existsSync(path.join(this.prefix,'drive_c','windows','mono'))&&!fs.existsSync(path.join(this.prefix,'drive_c','windows','Microsoft.NET')))this.log('mac runtime: wine-mono not seen in the prefix (the runner may fail)');
  fs.writeFileSync(mark,JSON.stringify({made:new Date().toISOString(),runtime:this.current().version,windows:'winxp'}));
  this.log('mac runtime: prefix ready in',Math.round((Date.now()-t0)/1000),'s');return true;
 }
 // DXVK's d3d9.dll next to ArmyOps.exe in the installed game files (the only file the Mac adds there; PAC knows it)
 placeD3d9(system){const c=this.current();const src=path.join(c.dir,c.rt.d3d9||'dxvk/x32/d3d9.dll');const dst=path.join(system,'d3d9.dll');
  let same=false;try{same=fs.statSync(dst).size===fs.statSync(src).size&&crypto.createHash('sha256').update(fs.readFileSync(dst)).digest('hex')===c.rt.d3d9Sha256;}catch{}
  if(!same){fs.copyFileSync(src,dst);this.log('mac runtime: d3d9.dll (DXVK) placed in',system);}}
 d3d9Sha256(){const c=this.current();return c?c.rt.d3d9Sha256:null;}
 // the runner interface NativeGame uses on macOS
 runner(){const self=this;return {
  available:system=>self.nativeReady()&&fs.existsSync(path.join(system,'ArmyOps.exe')),
  spawn:(helper,[system,...rest],opts)=>{self.placeD3d9(system);
   return spawn(self.wine(),[helper,self.winPath(system),...rest.filter(Boolean)],{...opts,env:self.env()});},
  // WM_CLOSE (the game saves and leaves the server cleanly), then a forced stop, then the prefix's wineserver only
  close:(force,stage)=>{const env=self.env();
   if(stage==='server')return execFile(self.wineserver(),['-k'],{env},()=>{});
   execFile(self.wine(),['taskkill',...(force?['/F']:[]),'/IM','ArmyOps.exe'],{env},()=>{});},
 };}
}
module.exports={MacRuntime,okUrl};
