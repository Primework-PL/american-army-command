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

class NativeGame extends EventEmitter{
 constructor({gameDir,helper,log}){super();this.gameDir=gameDir;this.helper=helper;this.log=log||(()=>{});this.proc=null;this.state='idle';this.info=null;}
 get system(){return path.join(this.gameDir(),'System');}
 available(){return process.platform==='win32'&&fs.existsSync(this.helper)&&fs.existsSync(path.join(this.system,'ArmyOps.exe'));}
 running(){return !!this.proc;}
 _set(state,extra={}){this.state=state;const s={state,...(this.info||{}),...extra};this.log('native game:',state,JSON.stringify(extra));this.emit('state',s);}
 // [AGP.HumanController] of User.ini: the player's name (the server rejects an empty one), no saved password, no
 // auto-login to the old login servers. Same keys as the browser build (launcher.js lanUserIni).
 writeUserIni(name){
  const file=path.join(this.system,'User.ini');let text;try{text=fs.readFileSync(file,'latin1');}catch{text='';}
  const sec=/^\[AGP\.HumanController\]\s*$/m;if(!sec.test(text))text=text.replace(/\s*$/,'\r\n\r\n[AGP.HumanController]\r\n');
  const set=(k,v)=>{const re=new RegExp('^'+k+'=.*$','m');text=re.test(text)?text.replace(re,k+'='+v):text.replace(sec,m=>m+'\r\n'+k+'='+v);};
  set('sSavedUserName',name);set('sSavedUserPassword','');set('bDontRememberUsernameAndPassword','False');set('bAutoLoad','False');
  fs.writeFileSync(file,text,'latin1');
 }
 start({kind,host,port,password,map,name,label}){
  if(this.proc)return {ok:false,error:'running'};
  if(!this.available())return {ok:false,error:'unavailable'};
  if(!NAME_RE.test(String(name||'')))return {ok:false,error:'name'};
  let url;
  if(kind==='server'){
   if(!/^[A-Za-z0-9.\-]{1,253}$/.test(String(host||''))||!(Number(port)>0&&Number(port)<65536))return {ok:false,error:'address'};
   url=`${host}:${Number(port)}`+(password?'?password='+String(password).replace(/[?#\s]/g,''):'');
  }else if(kind==='map'){
   if(!/^[A-Za-z0-9_]{1,64}$/.test(String(map||'')))return {ok:false,error:'map'};url=map;
  }else return {ok:false,error:'kind'};
  try{this.writeUserIni(name);}catch(e){this.log('User.ini',String(e));return {ok:false,error:'userini'};}
  this.info={kind,label:String(label||'').slice(0,80),map:kind==='map'?map:undefined};
  const logFile=path.join(this.system,'ArmyOps.log');try{fs.unlinkSync(logFile);}catch{}
  this.log('native game: start',kind,kind==='server'?`${host}:${port}`:map);
  const p=this.proc=spawn(this.helper,[this.system,url],{cwd:this.system,windowsHide:true,stdio:['ignore','pipe','pipe']});
  p.stdout.on('data',d=>String(d).split(/\r?\n/).filter(Boolean).forEach(l=>this.log('[run]',l)));
  p.stderr.on('data',d=>this.log('[run err]',String(d).trim()));
  p.on('error',e=>{this.log('native game: helper failed',String(e));this.proc=null;this._stopWatch();this._set('failed',{error:'start'});});
  p.on('exit',code=>{this.proc=null;this._stopWatch();const s=this.state;
   // aao285-run waits for the game and returns its exit code
   this._set(s==='failed'?'failed':'closed',{code,reason:this.closeReason||''});this.closeReason='';this.info=null;});
  this._set('starting');this._watch(logFile,kind);
  return {ok:true};
 }
 // Reads ArmyOps.log as the game writes it.
 _watch(file,kind){
  let pos=0,buf='',joined=false,inMap=false;const self=this;const t0=Date.now();
  const step=()=>{
   // A server that never answers leaves the original client on its menu: give up after 75 s.
   if(kind==='server'&&!joined&&Date.now()-t0>75000&&self.state!=='failed'){self.closeReason='timeout';self._set('failed',{error:'join',reason:'timeout'});self.close();}
   let fd;try{fd=fs.openSync(file,'r');}catch{return;}
   try{const size=fs.fstatSync(fd).size;if(size<pos)pos=0;if(size>pos){const b=Buffer.alloc(size-pos);fs.readSync(fd,b,0,b.length,pos);pos=size;buf+=b.toString('latin1');}}finally{fs.closeSync(fd);}
   const lines=buf.split(/\r?\n/);buf=lines.pop();
   for(const l of lines){
    const lvl=/^Log: Bringing Level (\w+)\.myLevel up for play/.exec(l);
    if(lvl&&lvl[1].toLowerCase()!=='entry'){inMap=true;if(kind==='map')self._set('playing');else if(!joined)self._set('loading',{mapName:lvl[1]});}
    if(/^Log: Browse: .*\?Name=/.test(l)&&self.state==='starting'&&kind==='server')self._set('connecting');
    if(kind==='server'&&!joined&&/has successfully joined the server/.test(l)){joined=true;self._set('joined');}
    // Back to the game's own menu after a server or a map: Disconnect, kick, lost connection, failed join.
    const back=/^Log: Browse: Entry\.aao\?(disconnect|failed|closed)/i.exec(l)||(inMap&&lvl&&lvl[1].toLowerCase()==='entry'?[l,'menu']:null);
    if(back){self.closeReason=back[1].toLowerCase();if(!joined&&kind==='server')self._set('failed',{error:'join',reason:self.closeReason});self.close();}
    if(/Server stopped|Failed to connect|Connection timed out|Your connection to the server/i.test(l))self.log('[game]',l.slice(0,200));
   }
  };
  this._timer=setInterval(step,400);
 }
 _stopWatch(){clearInterval(this._timer);this._timer=null;}
 // Polite close (WM_CLOSE: the game saves its settings), then a hard stop when it does not end.
 close(){
  if(!this.proc)return;
  const kill=force=>execFile('taskkill',['/IM','ArmyOps.exe',...(force?['/F']:[])],{windowsHide:true},()=>{});
  kill(false);setTimeout(()=>{if(this.proc)kill(true);},8000);
 }
}
module.exports={NativeGame};
