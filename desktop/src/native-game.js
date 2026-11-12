// The original game on Windows: the launcher starts System\ArmyOps.exe from the installed game files, the way Steam
// starts a game. aao285-run.exe (desktop/native) switches the client to LAN mode (no americasarmy.com authorization,
// those servers are gone) and the player name goes into User.ini. The page asks for a start (aao285Desktop.playNative)
// and gets the state back: starting -> loading -> joined / playing -> closed (or failed).
//
//   server:  ArmyOps.exe <host>:<public game port>[?password=...]
//   map:     ArmyOps.exe <MapPackage>   (training, free roam: offline, local)
//
// ArmyOps.log tells what the game does; when the player leaves a server (Disconnect, kicked, connection lost) the game
// returns to its own Entry menu, so the launcher closes it and the player is back in the launcher.
const {spawn,execFile}=require('child_process');const fs=require('fs');const path=require('path');const EventEmitter=require('events');

const NAME_RE=/^[A-Za-z0-9_.\-=\[\]{}()|^~!*+]{1,19}$/;// launcher account names (launcher.js MENTION_NAME)
const INI_FILES=['ArmyOps.ini','User.ini'];const INI_DEFAULTS={'ArmyOps.ini':'Default.ini','User.ini':'DefUser.ini'};
// key=value inside [section] only (keys such as Brightness exist in several sections); adds the key or the section.
function setSectionKey(text,section,key,value){
 const head=new RegExp('^\\['+section.replace(/[.\\[\]]/g,'\\$&')+'\\]\\s*$','m');const m=head.exec(text);
 if(!m)return text.replace(/\s*$/,'\r\n\r\n['+section+']\r\n'+key+'='+value+'\r\n');
 const start=m.index+m[0].length;const next=text.slice(start).search(/^\[/m);const end=next<0?text.length:start+next;
 const body=text.slice(start,end),re=new RegExp('^'+key.replace(/\W/g,'\\$&')+'\\s*=.*$','mi');
 return text.slice(0,start)+(re.test(body)?body.replace(re,key+'='+value):'\r\n'+key+'='+value+body)+text.slice(end);
}

class NativeGame extends EventEmitter{
 // an older aao285-run.exe passes unknown options on to ArmyOps.exe: --ptt only for a helper built with it
 // (.NET keeps string literals as UTF-16)
 helperHasPtt(){if(this._ptt===undefined){try{this._ptt=fs.readFileSync(this.helper).includes(Buffer.from('--ptt','utf16le'));}catch{this._ptt=false;}}return this._ptt;}
 // --mic-level: the helper reads "L <0-100>" lines on stdin and writes them into the in-game radio card (AAOVoiceHud
 // MicLevel), the level bar under your own name (owner, 8 Nov 2026)
 helperHasLevel(){if(this._lvl===undefined){try{this._lvl=fs.readFileSync(this.helper).includes(Buffer.from('--mic-level','utf16le'));}catch{this._lvl=false;}}return this._lvl;}
 micLevel(v){v=Math.max(0,Math.min(100,v|0));if(!this.proc||!this.levelPipe||v===this._lastLvl)return;this._lastLvl=v;
  try{this.proc.stdin.write('L '+v+'\n');}catch{}}
 // check(files, stage) -> {violations, fixed} from the server's settings policy (or null when it can't be reached)
 // runner (macOS, mac-native.js): {available(system), spawn(helper,[system,url],opts), close(force,stage)}; none = Windows
 constructor({gameDir,helper,log,check,runner}){super();this.gameDir=gameDir;this.helper=helper;this.runner=runner||null;this.log=log||(()=>{});this.check=check||(async()=>null);this.proc=null;this.state='idle';this.info=null;}
 _readDefault(name){try{return fs.readFileSync(path.join(this.system,INI_DEFAULTS[name]),'latin1');}catch{return '';}}
 _read(name){for(const f of [name,INI_DEFAULTS[name]]){try{return fs.readFileSync(path.join(this.system,f),'latin1');}catch{}}return '';}
 // The ini files ArmyOps.exe starts with: the player's own files from the account (the same ones the browser uses) or
 // the ones on disk, then the launcher's settings for the Windows engine (settings.set), then the player name.
 // Banned values (server policy) are set back to their defaults; the player is told which ones.
 async prepareIni(settings,name){
  const base=settings&&typeof settings.base==='object'&&settings.base||{};let files={};
  for(const n of INI_FILES)files[n]=typeof base[n]==='string'&&base[n].trim()?base[n]:this._read(n);
  // Display settings stay with this computer's ArmyOps.ini, like in the original game (owner, 6 Nov 2026): full screen,
  // the viewport sizes and the refresh rate from the file on disk win over the account's copy (a browser session had
  // written "window" into the shared account); a value the player just chose in the launcher comes in settings.set
  // below and still wins. Re-added after 3b763c6 (the borderless change had dropped it).
  {let disk='';try{disk=fs.readFileSync(path.join(this.system,'ArmyOps.ini'),'latin1');}catch{}
   const get=(text,section,key)=>{const head=new RegExp('^\\['+section.replace(/[.\\[\]]/g,'\\$&')+'\\]\\s*$','m');const m=head.exec(text);if(!m)return undefined;
    const start=m.index+m[0].length,next=text.slice(start).search(/^\[/m),body=text.slice(start,next<0?text.length:start+next);
    const v=(new RegExp('^'+key+'\\s*=\\s*(.*)$','mi')).exec(body);return v?v[1].trim():undefined;};
   if(disk&&typeof base['ArmyOps.ini']==='string'&&base['ArmyOps.ini'].trim())
    for(const [sec,keys] of [['WinDrv.WindowsClient',['StartupFullscreen','WindowedViewportX','WindowedViewportY','FullscreenViewportX','FullscreenViewportY','MenuViewportX','MenuViewportY']],['D3D9Drv.D3D9RenderDevice',['DesiredRefreshRate','OverrideDesktopRefreshRate']]])
     for(const k of keys){const v=get(disk,sec,k);if(v!==undefined&&/^[\w.\-]{0,64}$/.test(v))files['ArmyOps.ini']=setSectionKey(files['ArmyOps.ini'],sec,k,v);}}
  {const def=this._readDefault('ArmyOps.ini');const paths=(def.match(/^\[Core\.System\][\s\S]*?(?=^\[|(?![\s\S]))/mi)||[''])[0].split(/\r?\n/).filter(l=>/^Paths\s*=/i.test(l));
   if(paths.length)files['ArmyOps.ini']=files['ArmyOps.ini'].replace(/^(\[Core\.System\]\s*$)([\s\S]*?)(?=^\[|(?![\s\S]))/mi,(m,h,body)=>h+'\r\n'+paths.join('\r\n')+'\r\n'+body.split(/\r?\n/).filter(l=>l&&!/^Paths\s*=/i.test(l)).join('\r\n')+'\r\n\r\n');}
  for(const s of Array.isArray(settings&&settings.set)?settings.set:[]){
   if(!INI_FILES.includes(s.file)||!/^[\w.]{1,64}$/.test(String(s.section))||!/^\w{1,64}$/.test(String(s.key))||!/^[\w.\-]{0,64}$/.test(String(s.value)))continue;
   files[s.file]=setSectionKey(files[s.file],s.section,s.key,s.value);}
  const h='AGP.HumanController';
  files['User.ini']=setSectionKey(setSectionKey(setSectionKey(setSectionKey(files['User.ini'],h,'sSavedUserName',name),h,'sSavedUserPassword',''),h,'bDontRememberUsernameAndPassword','False'),h,'bAutoLoad','False');
  let violations=[];
  try{const r=await this.check(files,'start');if(r&&r.fixed){violations=r.violations||[];for(const n of INI_FILES)if(typeof r.fixed[n]==='string')files[n]=r.fixed[n];}}
  catch(e){this.log('settings check',String(e));}
  for(const n of INI_FILES)fs.writeFileSync(path.join(this.system,n),files[n],'latin1');
  return violations;
 }
 // After the game: the files as the game left them (settings changed in game), checked again, for the account.
 async collectIni(){
  const files={};for(const n of INI_FILES){try{files[n]=fs.readFileSync(path.join(this.system,n),'latin1');}catch{}}
  let violations=[];try{const r=await this.check(files,'exit');if(r&&r.fixed){violations=r.violations||[];Object.assign(files,r.fixed);
   if(violations.length)for(const n of INI_FILES)if(typeof files[n]==='string')fs.writeFileSync(path.join(this.system,n),files[n],'latin1');}}catch(e){this.log('settings check',String(e));}
  return {files,violations};
 }
 get system(){return path.join(this.gameDir(),'System');}
 available(){if(this.runner)return fs.existsSync(this.helper)&&this.runner.available(this.system);return process.platform==='win32'&&fs.existsSync(this.helper)&&fs.existsSync(path.join(this.system,'ArmyOps.exe'));}
 running(){return !!this.proc;}
 _set(state,extra={}){this.state=state;const s={state,...(this.info||{}),...extra};
  const {ini,...shown}=extra;this.log('native game:',state,JSON.stringify(shown));this.emit('state',s);}
 // env: extra environment for the game (sound-system.js: ALSOFT_CONF); not passed through the Mac runner
 async start({kind,host,port,password,map,name,label,settings,env}){
  if(this.proc||this.starting)return {ok:false,error:'running'};
  if(!this.available())return {ok:false,error:'unavailable'};
  if(!NAME_RE.test(String(name||'')))return {ok:false,error:'name'};
  let url;
  if(kind==='server'){
   if(!/^[A-Za-z0-9.\-]{1,253}$/.test(String(host||''))||!(Number(port)>0&&Number(port)<65536))return {ok:false,error:'address'};
   url=`${host}:${Number(port)}`+(password?'?password='+String(password).replace(/[?#\s]/g,''):'');
  }else if(kind==='map'){
   if(!/^[A-Za-z0-9_]{1,64}$/.test(String(map||'')))return {ok:false,error:'map'};url=map;
  }else return {ok:false,error:'kind'};
  let violations=[];this.starting=true;
  try{violations=await this.prepareIni(settings,name);}catch(e){this.log('ini',String(e));return {ok:false,error:'userini'};}
  finally{this.starting=false;}
  if(violations.length)this.log('native game: banned settings set back',JSON.stringify(violations.map(v=>v.key+'='+v.value)));
  this.info={kind,label:String(label||'').slice(0,80),map:kind==='map'?map:undefined,host:kind==='server'?host:undefined,port:kind==='server'?Number(port):undefined};
  const logFile=path.join(this.system,'ArmyOps.log');try{fs.unlinkSync(logFile);}catch{}
  this.log('native game: start',kind,kind==='server'?`${host}:${port}`:map);
  const pttVk=Number(settings&&settings.flags&&settings.flags.ptt)|0,ptt=pttVk>0&&pttVk<256&&this.helperHasPtt();
  this.levelPipe=ptt&&this.helperHasLevel();this._lastLvl=-1;
  const opts={cwd:this.system,windowsHide:true,stdio:[this.levelPipe?'pipe':'ignore','pipe','pipe'],...(env&&Object.keys(env).length&&!this.runner?{env:{...process.env,...env}}:{})};this.crashed=false;
  // Deathmatch / FFA servers (name with "Deathmatch" or "FFA"): aao285-run.exe --ffa makes every other player an enemy
  // --borderless: the launcher's display mode "Borderless" (settings.flags.borderless; owner 6 Nov 2026, OWNER-TASKS 34)
  const helperArgs=[this.system,...(kind==='server'&&/deathmatch|\bffa\b/i.test(String(label||''))?['--ffa']:[]),...(settings&&settings.flags&&settings.flags.borderless?['--borderless']:[]),
   // team voice push-to-talk (the player's key, settings.flags.ptt = Windows virtual key; only in push-to-talk mode):
   // the helper reports that key's down / up while the game window is in front
   ...(ptt?['--ptt',String(pttVk)]:[]),...(this.levelPipe?['--mic-level']:[]),url];
  const p=this.proc=this.runner?this.runner.spawn(this.helper,helperArgs,opts):spawn(this.helper,helperArgs,opts);
  p.stdout.on('data',d=>String(d).split(/\r?\n/).filter(Boolean).forEach(l=>{const m=/^PTT ([01])$/.exec(l.trim());if(m)return this.emit('ptt',m[1]==='1');this.log('[run]',l);}));
  p.stderr.on('data',d=>this.log('[run err]',String(d).trim()));
  p.on('error',e=>{this.log('native game: helper failed',String(e));this.proc=null;this._stopWatch();this._set('failed',{error:'start'});});
  p.on('exit',async code=>{this.proc=null;this._stopWatch();const s=this.state;
   // aao285-run waits for the game and returns its exit code; the ini files go back to the page for the account
   const ini=await this.collectIni().catch(()=>({files:null,violations:[]}));
   if(s==='failed')this._set('failed',{code,reason:this.closeReason||''});
   this._set('closed',{code,reason:this.closeReason||'',crash:!!this.crashed,ini:ini.files,violations:ini.violations});this.closeReason='';this.info=null;});
  this._set('starting',{violations});this._watch(logFile,kind);
  return {ok:true,violations};
 }
 // Reads ArmyOps.log as the game writes it.
 _watch(file,kind){
  let pos=0,buf='',joined=false,inMap=false;const self=this;const t0=Date.now();
  const step=()=>{
   // A server that never answers leaves the original client on its menu: give up after 75 s.
   // only a client still without the server's map gives up: once the map is up the player is in the game, whatever the
   // join line says (4 Nov: a ranked 1v1 on Tunnel was closed after 75 s in the middle of the first round)
   if(kind==='server'&&!joined&&!inMap&&Date.now()-t0>75000&&self.state!=='failed'){self.closeReason='timeout';self._set('failed',{error:'join',reason:'timeout'});self.close();}
   let fd;try{fd=fs.openSync(file,'r');}catch{return;}
   try{const size=fs.fstatSync(fd).size;if(size<pos)pos=0;if(size>pos){const b=Buffer.alloc(size-pos);fs.readSync(fd,b,0,b.length,pos);pos=size;buf+=b.toString('latin1');}}finally{fs.closeSync(fd);}
   const lines=buf.split(/\r?\n/);buf=lines.pop();
   for(const l of lines){
    const lvl=/^Log: Bringing Level (\w+)\.myLevel up for play/.exec(l);
    // the server's map is up for play: the client is on the server (joined: PAC watch and heartbeat start)
    if(lvl&&lvl[1].toLowerCase()!=='entry'){inMap=true;if(kind==='map'&&self.state!=='joined')self._set('playing');else if(!joined||self.state==='menu'){joined=true;self._set('joined',{mapName:lvl[1]});}}
    if(/^Log: Browse: .*\?Name=/.test(l)&&self.state==='starting'&&kind==='server')self._set('connecting');
    if(kind==='server'&&!joined&&/has successfully joined the server/.test(l)){joined=true;self._set('joined');}
    // Back to the game's own menu after a server or a map: Disconnect, kick, lost connection, failed join.
    // Back to the game's own menu (Disconnect, kick, lost connection, Leave Mission): the original game keeps running on
    // its main menu (owner, 5 Nov: Disconnect as in the original; only Exit Game ends the game and the launcher comes
    // back when the process ends). A server join that never got in still closes (the launcher shows why).
    const back=/^Log: Browse: Entry\.aao\?(disconnect|failed|closed)/i.exec(l)||(inMap&&lvl&&lvl[1].toLowerCase()==='entry'?[l,'menu']:null);
    if(back){const why=back[1].toLowerCase();
     if(!joined&&kind==='server'){self.closeReason=why;self._set('failed',{error:'join',reason:why});self.close();}
     else if(self.state!=='menu'){inMap=false;self._set('menu',{reason:why});}}
    // the engine's own crash report (General protection fault / Critical Error): the launcher offers help afterwards
    if(!self.crashed&&/^(Critical|Exit): .*(General protection fault|Critical Error|appError)|^Critical: /.test(l)){self.crashed=true;self.log('[game crash]',l.slice(0,300));}
    if(/Server stopped|Failed to connect|Connection timed out|Your connection to the server/i.test(l))self.log('[game]',l.slice(0,200));
   }
  };
  this._timer=setInterval(step,400);
 }
 _stopWatch(){clearInterval(this._timer);this._timer=null;}
 // Polite close (WM_CLOSE: the game saves its settings), then a hard stop when it does not end.
 close(){
  if(!this.proc)return;
  if(!this.closeReason)this.closeReason='launcher';// closed from the launcher (Cancel, quit, PAC): not a crash
  if(this.runner){const r=this.runner;r.close(false);setTimeout(()=>{if(this.proc)r.close(true);},8000);setTimeout(()=>{if(this.proc)r.close(true,'server');},14000);return;}
  const kill=force=>execFile('taskkill',['/IM','ArmyOps.exe',...(force?['/F']:[])],{windowsHide:true},()=>{});
  kill(false);setTimeout(()=>{if(this.proc)kill(true);},8000);
 }
}
module.exports={NativeGame};
