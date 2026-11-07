// Launcher updates (owner, 4 Nov: "required updates for all versions").
// Feed: https://aao285.gg/downloads/latest.json
//   {version, notes, url, minVersion?, required?,
//    win, winSha256, mac, macSha256, macIntel, macIntelSha256, linux, linuxSha256,
//    winVersion?, macVersion?, linuxVersion?}  per-platform version when one platform is ahead (0.1.3+)
// - version newer than ours: offered (Update now / Later), once per version per run.
// - minVersion newer than ours (or required:true on a newer version): required. The dialog has no "Later", and
//   play is blocked (main.js asks required()) until the user updates.
// - Windows: the installer is downloaded to the temp folder, checked against winSha256, started, and the app quits
//   (the NSIS installer replaces the installed version).
// - macOS (owner, 7 Nov: "the launcher must update itself, not download a new installer"): the zip is downloaded to
//   the temp folder, checked against macSha256 / macIntelSha256, unpacked with ditto, and a small shell script
//   (started detached) waits for this process to exit, swaps the .app bundle in place (old bundle renamed, new one
//   moved in, quarantine cleared) and opens the new version. Needs the bundle and its folder writable by the user
//   (an app in /Applications installed by the user is); otherwise the download opens in the browser as before.
// - Linux (7 Nov, Linux test bench): the AppImage (or a zip with it) is downloaded to the temp folder, checked against
//   linuxSha256, written next to the running AppImage ($APPIMAGE, set by the AppImage runtime) and renamed over it
//   (the running one stays mounted from its open file). A detached shell script restarts it after this process exits.
//   Needs $APPIMAGE and a writable file + folder; otherwise the download opens in the browser as before.
// The feed is checked at start and every 30 minutes, so a long session also learns about a required update.
// Windows (owner, 4 Nov: "the launcher updates itself"): a newer version downloads in the background, is checked
// against winSha256 and installs silently into the same folder (NSIS /S --force-run starts the new version), no dialog.
// While ArmyOps.exe runs it waits until the game is closed. The page gets the steps (desktop:update-state) for a toast.
// A failed silent update falls back to the dialog. macOS does the same silently (zip + ditto + bundle swap on
// quit / Restart now). Linux: AppImage replaced in place the same way (silent, Restart now / on quit).
const {app,dialog,shell,net}=require('electron');
const fs=require('fs');const path=require('path');const os=require('os');const crypto=require('crypto');const {spawn,execFileSync}=require('child_process');

// macOS: the .app bundle this process runs from (…/AAO285.app/Contents/MacOS/AAO285 -> …/AAO285.app), or null
function macBundle(){if(process.platform!=='darwin')return null;const b=path.resolve(app.getPath('exe'),'..','..','..');return /\.app$/i.test(b)&&fs.existsSync(path.join(b,'Contents','MacOS'))?b:null;}
// can this user replace the bundle in place?
function macReplaceable(){const b=macBundle();if(!b)return false;try{fs.accessSync(b,fs.constants.W_OK);fs.accessSync(path.dirname(b),fs.constants.W_OK);return true;}catch{return false;}}
// Linux: the AppImage file this process runs from (the runtime exports $APPIMAGE), or null (extracted / dev run)
function linuxImage(){if(process.platform!=='linux')return null;const f=process.env.APPIMAGE;try{return f&&fs.statSync(f).isFile()?f:null;}catch{return null;}}
function linuxReplaceable(){const f=linuxImage();if(!f)return false;try{fs.accessSync(f,fs.constants.W_OK);fs.accessSync(path.dirname(f),fs.constants.W_OK);return true;}catch{return false;}}
const LINUX_SWAP=`#!/bin/sh
# AAO285 Linux self-update: waits for the running launcher to exit, renames the new AppImage over the old one, starts it
while kill -0 "$PID" 2>/dev/null; do sleep 0.2; done
if mv -f "$NEW" "$APP"; then
 chmod 0755 "$APP"
 echo "replaced $APP" >> "$LOG"
else
 echo "replace failed, old version kept" >> "$LOG"
fi
[ "$RELAUNCH" = 1 ] && (cd "$(dirname "$APP")" && "$APP" >/dev/null 2>&1 &)
rm -rf "$STAGE"
`;
// the shell script that swaps the bundle once the launcher has exited (written to the staging folder)
const MAC_SWAP=`#!/bin/sh
# AAO285 macOS self-update: waits for the running launcher to exit, swaps the .app bundle, starts the new one
while kill -0 "$PID" 2>/dev/null; do sleep 0.2; done
OLD="$APP.old-$$"
rm -rf "$OLD"
if mv "$APP" "$OLD" && mv "$NEW" "$APP"; then
 rm -rf "$OLD"
 xattr -dr com.apple.quarantine "$APP" 2>/dev/null
 echo "swapped $APP" >> "$LOG"
else
 echo "swap failed, old version kept" >> "$LOG"
 [ -d "$OLD" ] && [ ! -d "$APP" ] && mv "$OLD" "$APP"
fi
[ "$RELAUNCH" = 1 ] && open "$APP"
rm -rf "$STAGE"
`;

// 10 minutes: an open launcher learns about a new version soon (owner, 4 Nov)
const EVERY=10*60*1000;
const cmp=(a,b)=>{const p=s=>String(s||'0').split(/[.-]/).map(x=>parseInt(x,10)||0);const x=p(a),y=p(b);
 for(let i=0;i<3;i++)if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);return 0;};

// Which download fits this computer: {link, sha256}
function pick(m){
 if(process.platform==='win32')return {link:m.win,sha256:m.winSha256};
 if(process.platform==='darwin')return process.arch==='x64'&&m.macIntel?{link:m.macIntel,sha256:m.macIntelSha256}:{link:m.mac,sha256:m.macSha256};
 if(process.platform==='linux')return {link:m.linux,sha256:m.linuxSha256};
 return {};
}

class Updates{
 constructor({feed,win,log,gameRunning}){this.feed=feed;this.win=win;this.log=log;this.gameRunning=gameRunning||null;this.info=null;this.shown=new Set();this.busy=false;this.timer=null;}
 // {version, newer, required, link, sha256, notes} or null (feed not read yet / failed)
 required(){return this.info&&this.info.required?this.info:null;}
 start(){this.check(false);this.timer=setInterval(()=>this.check(false),EVERY);this.timer.unref?.();}
 async read(){
  const r=await net.fetch(this.feed,{cache:'no-store',bypassCustomProtocolHandlers:true});if(!r.ok)throw Error('HTTP '+r.status);
  const m=await r.json();const mine=app.getVersion();
  {const pv=m[{win32:'winVersion',darwin:'macVersion',linux:'linuxVersion'}[process.platform]];if(pv)m.version=pv;}
  const newer=cmp(m.version,mine)>0;
  const required=(m.minVersion&&cmp(m.minVersion,mine)>0)||(m.required===true&&newer);
  const p=pick(m);
  this.info={version:String(m.version||''),newer,required:!!(required&&newer),notes:String(m.notes||''),
   link:p.link||m.url||'https://aao285.gg/downloads/',sha256:p.sha256||'',page:m.url||'https://aao285.gg/downloads/'};
  return this.info;
 }
 async check(interactive){
  let u;try{u=await this.read();}catch(e){this.log('update check failed',this.feed,String(e));
   if(interactive)dialog.showMessageBox(this.win()||undefined,{type:'warning',title:'Updates',message:'Could not check for updates.',detail:`${this.feed}\n${e.message||e}`});return null;}
  this.log('update check',this.feed,u.version,u.newer?(u.required?'required':'newer'):'same');
  if(u.newer&&!interactive&&this.silentOk(u)){this.auto(u);return u;}
  if(!u.newer){if(interactive)dialog.showMessageBox(this.win()||undefined,{type:'info',title:'Updates',message:'AAO285 is up to date.',detail:`Version ${app.getVersion()}`});return u;}
  if(interactive||u.required||!this.shown.has(u.version)){this.shown.add(u.version);await this.offer(u);}
  return u;
 }
 silentOk(u){if(!u.sha256||!app.isPackaged||this.failedSilent)return false;
  if(process.platform==='win32')return /\.exe$/i.test(String(u.link||''));
  if(process.platform==='darwin')return /\.zip$/i.test(String(u.link||''))&&macReplaceable();
  if(process.platform==='linux')return this.linuxOk(u);
  return false;}
 // Linux in-place update possible (AppImage or zip link + hash, packaged app running from a writable $APPIMAGE)
 linuxOk(u){return process.platform==='linux'&&/\.(AppImage|zip)$/i.test(String(u.link||''))&&!!u.sha256&&app.isPackaged&&linuxReplaceable();}
 // macOS in-place update possible for this feed entry (zip + hash, packaged app, writable bundle)
 macOk(u){return process.platform==='darwin'&&/\.zip$/i.test(String(u.link||''))&&!!u.sha256&&app.isPackaged&&macReplaceable();}
 state(s){const w=this.win();if(w&&!w.isDestroyed())w.webContents.send('desktop:update-state',s);}
 // silent update: wait for the game to close, then download, verify, install, restart
 auto(u){if(this.busy||this.waiting)return;
  if(this.gameRunning&&this.gameRunning()){this.waiting=setInterval(()=>{if(!this.gameRunning()){clearInterval(this.waiting);this.waiting=null;this.auto(u);}},15000);this.waiting.unref?.();
   this.state({state:'waiting',version:u.version});return;}
  this.install(u,true);}
 // the player chose Restart now (never while the game runs)
 apply(){if(!this.ready||(this.gameRunning&&this.gameRunning()))return false;const f=this.ready.file;this.applied=true;this.state({state:'installing',version:this.ready.version});
  try{if(this.ready.mac)this.macSwap(true);else if(this.ready.linux)this.linuxSwap(true);else{const c=spawn(f,['/S','--force-run'],{detached:true,stdio:'ignore'});c.unref();}}
  catch(e){this.log('update apply failed',String(e));this.applied=false;return false;}
  setTimeout(()=>app.quit(),800);return true;}
 // AAO285 closes with a downloaded update: it installs now, quietly; the next start is the new version
 installOnQuit(){if(!this.ready||this.applied)return;this.applied=true;
  try{if(this.ready.mac)this.macSwap(false);else if(this.ready.linux)this.linuxSwap(false);else{const c=spawn(this.ready.file,['/S'],{detached:true,stdio:'ignore'});c.unref();}this.log('update installs on quit',this.ready.version);}
  catch(e){this.log('update on quit failed',String(e));}}
 // macOS: unpack the verified zip next to it and find the .app inside -> this.ready.mac = {app, stage}
 macPrepare(file,version){const stage=file.replace(/\.zip$/i,'')+'-unpacked';fs.rmSync(stage,{recursive:true,force:true});fs.mkdirSync(stage,{recursive:true});
  execFileSync('/usr/bin/ditto',['-x','-k',file,stage],{stdio:'ignore',timeout:10*60*1000});
  const found=fs.readdirSync(stage).find(n=>/\.app$/i.test(n)&&fs.existsSync(path.join(stage,n,'Contents','MacOS')));if(!found)throw Error('no .app in the zip');
  const bundle=macBundle();if(!bundle||!macReplaceable())throw Error('the app bundle is not replaceable');
  try{fs.unlinkSync(file);}catch{}
  return {app:path.join(stage,found),stage,bundle,version};}
 // macOS: start the swap script (detached), it waits for this process to end
 macSwap(relaunch){const m=this.ready.mac;const script=path.join(m.stage,'swap.sh');fs.writeFileSync(script,MAC_SWAP,{mode:0o755});
  const logFile=path.join(app.getPath('userData'),'update-swap.log');
  const c=spawn('/bin/sh',[script],{detached:true,stdio:'ignore',env:{...process.env,PID:String(process.pid),APP:m.bundle,NEW:m.app,STAGE:m.stage,RELAUNCH:relaunch?'1':'0',LOG:logFile}});c.unref();
  this.log('update swap script started',m.app,'->',m.bundle,relaunch?'(relaunch)':'(on quit)');}
// Linux: the verified file -> this.ready.linux = {image: new AppImage in the staging folder, stage, target}
 linuxPrepare(file,version){const stage=file.replace(/\.(zip|AppImage)$/i,'')+'-stage';fs.rmSync(stage,{recursive:true,force:true});fs.mkdirSync(stage,{recursive:true});
  let image;
  if(/\.zip$/i.test(file)){execFileSync('unzip',['-o','-q',file,'-d',stage],{stdio:'ignore',timeout:10*60*1000});
   const found=fs.readdirSync(stage).find(n=>/\.AppImage$/i.test(n));if(!found)throw Error('no AppImage in the zip');image=path.join(stage,found);}
  else{image=path.join(stage,path.basename(file));fs.renameSync(file,image);}
  const head=Buffer.alloc(4);const fd=fs.openSync(image,'r');fs.readSync(fd,head,0,4,0);fs.closeSync(fd);
  if(head.readUInt32BE(0)!==0x7f454c46)throw Error('the update is not an AppImage');
  fs.chmodSync(image,0o755);const target=linuxImage();if(!target||!linuxReplaceable())throw Error('the AppImage is not replaceable');
  try{fs.unlinkSync(file);}catch{}
  return {image,stage,target,version};}
 // Linux: start the swap script (detached), it waits for this process to end
 linuxSwap(relaunch){const m=this.ready.linux;const script=path.join(m.stage,'swap.sh');fs.writeFileSync(script,LINUX_SWAP,{mode:0o755});
  const logFile=path.join(app.getPath('userData'),'update-swap.log');
  const c=spawn('/bin/sh',[script],{detached:true,stdio:'ignore',env:{...process.env,PID:String(process.pid),APP:m.target,NEW:m.image,STAGE:m.stage,RELAUNCH:relaunch?'1':'0',LOG:logFile}});c.unref();
  this.log('update swap script started',m.image,'->',m.target,relaunch?'(relaunch)':'(on quit)');}
 status(){return this.ready?{state:'ready',version:this.ready.version}:null;}
 async offer(u=this.info){
  if(!u||!u.newer||this.busy||this.dialogOpen)return false;
  // never during a game: the installer could not replace a running helper, and the match would be lost
  if(this.gameRunning&&this.gameRunning())return false;
  this.dialogOpen=true;
  const buttons=u.required?['Update now','Quit']:['Update now','Later'];
  const res=await dialog.showMessageBox(this.win()||undefined,{type:u.required?'warning':'info',title:u.required?'Update required':'Update available',
   message:u.required?`AAO285 ${u.version} is required to play.`:`AAO285 ${u.version} is available.`,
   detail:(u.notes?u.notes+'\n\n':'')+`You have ${app.getVersion()}.`+(process.platform==='win32'?'\nThe installer downloads now and starts by itself.':(process.platform==='darwin'&&this.macOk(u))||(process.platform==='linux'&&this.linuxOk(u))?'\nThe update downloads now and AAO285 restarts by itself.':''),
   buttons,defaultId:0,cancelId:1,noLink:true}).finally(()=>{this.dialogOpen=false;});
  if(res.response===0)return this.install(u);
  if(u.required)app.quit();
  return false;
 }
 async install(u=this.info,silent=false){
  if(!u||this.busy)return false;
  if(!/^https:\/\//i.test(String(u.link||''))&&!/^http:\/\/127\.0\.0\.1[:/]/i.test(String(u.link||'')))return false;
  const inPlace=process.platform==='win32'?/\.exe$/i.test(u.link)&&!!u.sha256:process.platform==='linux'?this.linuxOk(u):this.macOk(u);
  if(!inPlace){shell.openExternal(u.link);return true;}
  this.busy=true;const w=this.win();const file=path.join(os.tmpdir(),path.basename(new URL(u.link).pathname));
  try{
   this.log('update download',u.link,'->',file,silent?'(silent)':'');this.state({state:'downloading',version:u.version,progress:0});
   const r=await net.fetch(u.link,{cache:'no-store',bypassCustomProtocolHandlers:true,signal:AbortSignal.timeout(15*60*1000)});if(!r.ok||!r.body)throw Error('HTTP '+r.status);
   const total=Number(r.headers.get('content-length'))||0;const h=crypto.createHash('sha256');const out=fs.createWriteStream(file+'.part');let outErr=null;out.on('error',e=>{outErr=e;});
   let done=0;const reader=r.body.getReader();
   for(;;){const {value,done:end}=await reader.read();if(end)break;const b=Buffer.from(value);h.update(b);done+=b.length;
    if(outErr)throw outErr;
    if(!out.write(b))await new Promise(res=>{out.once('drain',res);out.once('error',res);});
    if(w&&!w.isDestroyed()&&total){w.setProgressBar(done/total);if(done%(8<<20)<b.length)this.state({state:'downloading',version:u.version,progress:done/total});}}
   await new Promise((res,rej)=>out.end(e=>e?rej(e):res()));
   const sum=h.digest('hex');if(sum!==u.sha256.toLowerCase())throw Error('SHA-256 does not match ('+sum+')');
   fs.renameSync(file+'.part',file);this.log('update verified',sum,done,'bytes;',process.platform==='win32'?'starting the installer':'unpacking');
   if(process.platform==='darwin'){const mac=this.macPrepare(file,u.version);
    if(silent){this.ready={file,version:u.version,mac};this.log('update ready',u.version,'(restart from the page or on quit)');this.state({state:'ready',version:u.version});return true;}
    this.ready={file,version:u.version,mac};this.applied=true;this.state({state:'installing',version:u.version});this.macSwap(true);setTimeout(()=>app.quit(),800);return true;}
   if(process.platform==='linux'){const linux=this.linuxPrepare(file,u.version);
    if(silent){this.ready={file,version:u.version,linux};this.log('update ready',u.version,'(restart from the page or on quit)');this.state({state:'ready',version:u.version});return true;}
    this.ready={file,version:u.version,linux};this.applied=true;this.state({state:'installing',version:u.version});this.linuxSwap(true);setTimeout(()=>app.quit(),800);return true;}
   // silent: never restart by itself (4 Nov: a player in the matchmaking queue lost his launcher to an update). The
   // page shows 'Launcher <v> ready · Restart now'; otherwise it installs when AAO285 is closed.
   if(silent){this.ready={file,version:u.version};this.log('update ready',u.version,'(restart from the page or on quit)');this.state({state:'ready',version:u.version});return true;}
   this.state({state:'installing',version:u.version});
   // silent: NSIS /S installs over the current version (same folder, per user) and --force-run starts it again
   await new Promise((res,rej)=>{const c=spawn(file,silent?['/S','--force-run']:[],{detached:true,stdio:'ignore'});c.once('error',rej);c.once('spawn',()=>{c.unref();res();});});
   setTimeout(()=>app.quit(),800);return true;
  }catch(e){this.log('update install failed',String(e));try{fs.unlinkSync(file+'.part');}catch{}
   this.state({state:'failed',version:u.version});if(silent){this.failedSilent=true;this.busy=false;return this.offer(u);}
   const r=await dialog.showMessageBox(w||undefined,{type:'error',title:'Update',message:'The update could not be installed.',
    detail:`${e.message||e}\n\nDownload it from ${u.page} instead.`,buttons:['Open download page','Close'],defaultId:0,cancelId:1});
   if(r.response===0)shell.openExternal(u.page);return false;
  }finally{this.busy=false;if(w&&!w.isDestroyed())w.setProgressBar(-1);}
 }
}
module.exports={Updates,cmp,pick};
