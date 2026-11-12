// AAO285 desktop launcher: play.aao285.gg in its own window (1:1 the web launcher), with the game files installed on
// disk and served to the page from there. See desktop/README.md.
const {app,BrowserWindow,Menu,ipcMain,dialog,shell,session,nativeTheme,net,screen,globalShortcut}=require('electron');
const fs=require('fs');const path=require('path');
const config=require('./config');const {log}=require('./log');const {GameFiles}=require('./game-files');const protocol=require('./protocol');
const {NativeGame}=require('./native-game');const {ScoreOverlay}=require('./score-overlay');const {MacRuntime}=require('./mac-native');const {Pac}=require('./pac');const sound=require('./sound-system');const {Updates}=require('./updates');

const ROOT=path.join(__dirname,'..');const UI=path.join(ROOT,'ui');const ICON=path.join(ROOT,'build','icon.png');
const BG='#0b0c0e';
// Hosts the sign-in flow may visit inside the window (Google and Discord OAuth pages); any other site opens in the
// system browser.
const OAUTH_HOSTS=[/^accounts\.google\.com$/,/^accounts\.youtube\.com$/,/^(www\.)?google\.(com|pl|de|nl|cz|hr|es|fr|co\.uk)$/,/^(www\.|canary\.|ptb\.)?discord\.com$/];

app.setName('AAO285');
// --user-data first: the single-instance lock lives in the profile folder, so a separate profile (tests, a second
// account) runs next to the normal app instead of only bringing the other window to the front.
if(config.flag('user-data'))app.setPath('userData',path.resolve(String(config.flag('user-data'))));
// second start: the first window comes to the front (second-instance); this process stops before any setup
if(!app.requestSingleInstanceLock()){app.exit(0);}
// aao285:// opens this app (installer registers it too; dev runs register electron + this folder)
if(process.defaultApp){if(process.argv.length>=2)app.setAsDefaultProtocolClient('aao285',process.execPath,[path.resolve(process.argv[1])]);}else app.setAsDefaultProtocolClient('aao285');
// Dual-GPU Macs: use the discrete GPU for the game. WebGPU itself is on by default in Electron (Chromium) on macOS
// and Windows; --unsafe-webgpu turns it on where Chromium still keeps it behind a flag (Linux).
app.commandLine.appendSwitch('force_high_performance_gpu');
if(config.flag('unsafe-webgpu')||process.platform==='linux')app.commandLine.appendSwitch('enable-unsafe-webgpu');
// Linux (7 Nov, Linux test bench on Ubuntu 24.04): Chromium draws classic scrollbars there, so the launcher's side bar
// showed a grey scrollbar; overlay scrollbars look like on Windows/macOS. Wayland sessions (GNOME, KDE, SteamOS) get a
// native Wayland window (sharp text on HiDPI, no XWayland scaling) unless --x11 asks for the old path.
if(process.platform==='linux'){app.commandLine.appendSwitch('enable-features','OverlayScrollbar');
 if(!config.flag('x11'))app.commandLine.appendSwitch('ozone-platform-hint','auto');}
app.setAppLogsPath(path.join(app.getPath('userData'),'logs'));

let pendingLink=(process.argv||[]).map(String).find(a=>/^aao285:/i.test(a))||null;
let scoreOverlay=null,win=null,splash=null,installer=null,gameFiles=null,stats=null,nativeGame=null,pac=null,pacFindings=[],macRuntime=null,licenses=null;
// no update install while ArmyOps.exe runs (audit 4 Nov: the hook existed but was never passed)
const updates=new Updates({feed:config.flag('update-feed')||config.UPDATE_FEED,win:()=>win,log,gameRunning:()=>!!(nativeGame&&nativeGame.running())});
// Windows: games start as the original ArmyOps.exe (native-game.js); --no-native keeps the built-in engine (tests).
const HELPER=app.isPackaged?path.join(process.resourcesPath,'native','aao285-run.exe'):path.join(__dirname,'..','native','aao285-run.exe');
// Play gate (owner, 4 Nov): sign in first, then install every game file, only then play. The launcher page reports its
// sign-in state (aao285Desktop.gate) and asks before every game start (aao285Desktop.gameFilesReady); a page without
// that hook (older play.aao285.gg) gets the old behaviour: Game Files offered once at the first start.
const gate={signedIn:false,name:'',hooked:false};
const START_URL=config.startUrl();const APP_ORIGIN=new URL(START_URL).origin;
const BUILD=(()=>{try{return JSON.parse(fs.readFileSync(path.join(ROOT,'build-info.json'),'utf8'));}catch{return {build:'dev',date:''};}})();
const preloadDir=()=>{const own=path.join(ROOT,'preload');return fs.existsSync(own)?own:path.join(ROOT,'..','work','input-probe','preload');};

// ---------------- windows ----------------
function createSplash(){
 splash=new BrowserWindow({width:560,height:340,frame:false,resizable:false,movable:true,show:false,center:true,backgroundColor:BG,
  skipTaskbar:false,title:'AAO285',icon:ICON,webPreferences:{preload:path.join(__dirname,'preload-ui.js'),sandbox:true}});
 splash.loadFile(path.join(UI,'splash.html'),{query:{host:new URL(START_URL).host,version:app.getVersion()}});
 splash.once('ready-to-show',()=>splash&&splash.show());
 splash.on('closed',()=>{splash=null;});
}
const splashStatus=t=>{if(splash&&!splash.isDestroyed())splash.webContents.send('status',t);};
function savedBounds(){
 const s=config.load().window||{};const b={width:config.DEFAULT_SIZE.width,height:config.DEFAULT_SIZE.height};
 if(s.width>=config.MIN_SIZE.width&&s.height>=config.MIN_SIZE.height){b.width=s.width;b.height=s.height;}
 // Restore the position only when it is still on a connected screen.
 if(Number.isFinite(s.x)&&Number.isFinite(s.y)){const d=screen.getDisplayMatching({x:s.x,y:s.y,width:b.width,height:b.height});
  const a=d.workArea;if(s.x<a.x+a.width-100&&s.y<a.y+a.height-100&&s.x+b.width>a.x+100&&s.y>=a.y-20){b.x=s.x;b.y=s.y;}}
 return {bounds:b,maximized:!!s.maximized};
}
function createMain(){
 const {bounds,maximized}=savedBounds();
 win=new BrowserWindow({...bounds,minWidth:config.MIN_SIZE.width,minHeight:config.MIN_SIZE.height,show:false,backgroundColor:BG,
  title:'AAO285 '+app.getVersion(),icon:ICON,autoHideMenuBar:true,fullscreenable:true,useContentSize:true,
  webPreferences:{preload:path.join(__dirname,'preload-app.js'),contextIsolation:true,sandbox:true,backgroundThrottling:false,spellcheck:false}});
 if(maximized)win.maximize();
 // the window title always names the launcher version (owner, 4 Nov: which version am I on?)
 win.on('page-title-updated',e=>{e.preventDefault();win.setTitle('AAO285 '+app.getVersion());});
 let t=null;const remember=()=>{clearTimeout(t);t=setTimeout(()=>{if(!win||win.isDestroyed()||win.isFullScreen()||win.isMinimized())return;
  saveState();},400);};
 win.on('resize',remember);win.on('move',remember);win.on('maximize',remember);win.on('unmaximize',remember);
 win.on('close',()=>{if(!win.isFullScreen()&&!win.isMinimized())saveState();});
 win.on('closed',()=>{win=null;if(installer&&!installer.isDestroyed())installer.close();});
 win.on('enter-full-screen',()=>win.webContents.send('desktop:fullscreen',true));
 win.on('leave-full-screen',()=>win.webContents.send('desktop:fullscreen',false));
 const wc=win.webContents;
 // The window (title bar, Mission Control, Window menu, Dock) is called AAO285, not the page's long <title>.
 win.on('page-title-updated',e=>e.preventDefault());
 guardNavigation(wc);
 let shown=false;const reveal=()=>{if(shown||!win)return;shown=true;win.show();win.focus();
  if(splash&&!splash.isDestroyed())setTimeout(()=>splash&&splash.close(),150);};
 wc.on('did-start-loading',()=>splashStatus('Loading the launcher…'));
 wc.on('did-finish-load',()=>{splashStatus('Ready');reveal();setTimeout(()=>{if(!gate.hooked)maybeOfferInstall();},15000);});
 wc.on('did-fail-load',(e,code,desc,url,isMain)=>{
  if(!isMain||code===-3)return;log('load failed',code,desc,url);
  win.loadFile(path.join(UI,'offline.html'),{query:{url:START_URL,error:`${desc} (${code})`}});});
 wc.on('render-process-gone',(e,d)=>{log('renderer gone',d);if(d.reason==='clean-exit')return;
  dialog.showMessageBox(win,{type:'error',title:'AAO285',message:'The game window stopped ('+d.reason+').',buttons:['Reload','Close'],defaultId:0})
   .then(r=>{if(r.response===0&&win)win.loadURL(START_URL);});});
 wc.on('console-message',(e,...a)=>{const d=e&&e.message!==undefined?e:{level:a[0],message:a[1],sourceId:a[3],lineNumber:a[2]};
  const lvl=typeof d.level==='number'?['debug','info','warning','error'][d.level]:d.level;
  if(lvl==='warning'||lvl==='error')log('[page '+lvl+']',String(d.message).slice(0,800),d.sourceId?`(${d.sourceId}:${d.lineNumber})`:'');});
 // A page that hangs on a slow network still shows the window after a while (the splash says what is going on).
 setTimeout(reveal,25000);
 const first=linkUrl(pendingLink);pendingLink=null;
 log('loading',first||START_URL);win.loadURL(first||START_URL);
}
// Remembers the content size (the page's resolution) and the window position; a maximized window keeps the old size.
function saveState(){
 const max=win.isMaximized();const old=config.load().window||{};
 if(max){config.save({window:{...old,maximized:true}});return;}
 const [width,height]=win.getContentSize();const {x,y}=win.getBounds();config.save({window:{x,y,width,height,maximized:false}});
}
function guardNavigation(wc){
 const allowed=url=>{try{const u=new URL(url);if(u.origin===APP_ORIGIN||u.protocol==='devtools:')return true;
  return u.protocol==='https:'&&OAUTH_HOSTS.some(r=>r.test(u.hostname));}catch{return false;}};
 const external=url=>{if(/^(https?|mailto):/i.test(url)){log('external',url);shell.openExternal(url);}};
 wc.on('will-navigate',(e,url)=>{if(!allowed(url)){e.preventDefault();external(url);}});
 wc.on('will-redirect',(e,url,inPlace,isMain)=>{if(isMain&&!allowed(url)){e.preventDefault();external(url);}});
 wc.setWindowOpenHandler(({url})=>{
  try{if(new URL(url).origin===APP_ORIGIN)return {action:'allow',overrideBrowserWindowOptions:{backgroundColor:BG,autoHideMenuBar:true,icon:ICON,width:1100,height:760}};}catch{}
  external(url);return {action:'deny'};});
 wc.on('did-create-window',child=>guardNavigation(child.webContents));
}
// Native play on Windows (helper present); the game files themselves are checked by the gate at every start.
// macOS (Apple silicon): the original game through the bundled runtime once it is installed, unless the player picked
// the built-in engine (mac-native.js); Intel Macs keep the built-in engine.
const useNative=()=>!config.flag('no-native')&&fs.existsSync(HELPER)&&(process.platform==='win32'||!!(macRuntime&&macRuntime.nativeReady()));
async function filesReady(){if(!gameFiles.sizes)await gameFiles.loadManifest().catch(()=>{});return gameFiles.ready();}
// Game file updates (owner, 5 Nov 2026: "everything must come with the launcher update, not when joining a map"):
// once the game is installed, new or changed game files (files.json on the server) are downloaded at once, without the
// Game Files window or a question: when the app starts / the player signs in (so a new launcher version brings them
// along) and again before every game start (files.json fetched again; Join waits for it). Only a first install, or a
// very large gap (more than 300 MB and more than 5% of the game), still opens the Game Files window.
const UPDATE_LIMIT=300*2**20;let fileUpdate=null;
function autoUpdateFiles(reason){if(fileUpdate)return fileUpdate;
 fileUpdate=(async()=>{try{await gameFiles.loadManifest().catch(e=>log('game files: manifest',String(e)));let r=gameFiles.ready();if(r.ready||!gameFiles.sizes)return r;
  const total=Object.values(gameFiles.sizes).reduce((a,b)=>a+b,0);if(r.need>UPDATE_LIMIT&&r.need>total*0.05)return r;
  log('game files: update,',r.files,'files,',r.need,'bytes ('+reason+')');
  if(win&&!win.isDestroyed())win.webContents.send('desktop:native',{state:'files-update',files:r.files,bytes:r.need});
  await gameFiles.install(['full']).catch(e=>log('game files: update failed',String(e)));
  r=gameFiles.ready();log('game files: update',r.ready?'done':'incomplete ('+r.files+' files left)');return r;}
  finally{fileUpdate=null;}})();
 return fileUpdate;}
function pushFilesState(){if(installer&&!installer.isDestroyed())installer.webContents.send('files:progress',{...gameFiles.summary(),signedIn:gate.signedIn});}
async function setGate(signedIn,name){
 const was=gate.signedIn;gate.hooked=true;gate.signedIn=!!signedIn;gate.name=signedIn?String(name||'').slice(0,40):'';
 if(was!==gate.signedIn)log('gate: signed',gate.signedIn?'in as '+gate.name:'out');
 pushFilesState();
 // Just signed in (or already signed in when the app starts) and files missing: an update downloads by itself
 // (autoUpdateFiles); only a first install brings up the Game Files window.
 if(gate.signedIn&&!was&&!(await filesReady()).ready&&!(await autoUpdateFiles('start')).ready)setTimeout(openInstaller,600);
}
function openInstaller(){
 if(installer&&!installer.isDestroyed()){installer.show();installer.focus();return;}
 installer=new BrowserWindow({width:760,height:700,minWidth:640,minHeight:520,parent:process.platform==='darwin'?undefined:win||undefined,
  show:false,backgroundColor:BG,title:'AAO285 – Game files',icon:ICON,autoHideMenuBar:true,
  webPreferences:{preload:path.join(__dirname,'preload-ui.js'),sandbox:true}});
 installer.loadFile(path.join(UI,'install.html'));installer.once('ready-to-show',()=>installer.show());
 installer.on('closed',()=>{installer=null;});
}
function maybeOfferInstall(){
 const s=config.load();if(s.installOffered||config.flag('no-install-prompt'))return;
 if(gameFiles&&gameFiles.summary().files>0)return;
 config.save({installOffered:true});setTimeout(openInstaller,1200);
}

// ---------------- menu ----------------
function toggleFullscreen(){if(!win)return false;const on=!win.isFullScreen();win.setFullScreen(on);return on;}
function buildMenu(){
 const mac=process.platform==='darwin';
 const about={label:'About AAO285',click:showAbout};const updates={label:'Check for Updates…',click:()=>checkForUpdates(true)};
 const template=[
  ...(mac?[{label:'AAO285',submenu:[about,updates,{type:'separator'},{role:'services'},{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'unhide'},{type:'separator'},{role:'quit'}]}]:[]),
  {label:'Game',submenu:[
   {label:'Game Files…',accelerator:'CmdOrCtrl+Shift+I',click:openInstaller},
   {label:'Launcher Home',accelerator:'CmdOrCtrl+Shift+H',click:()=>win&&win.loadURL(START_URL)},
   {type:'separator'},
   {label:'Reload',accelerator:'CmdOrCtrl+R',click:()=>win&&win.webContents.reload()},
   {label:'Force Reload',accelerator:'CmdOrCtrl+Shift+R',click:()=>win&&win.webContents.reloadIgnoringCache()},
   {label:'Clear Cache…',click:clearCache},
   ...(mac?[]:[{type:'separator'},{role:'quit'}])]},
  {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
  {label:'View',submenu:[
   // macOS: the standard item (Ctrl+Cmd+F, same native full screen as the green button); F11 works on every system.
   ...(mac?[{role:'togglefullscreen'},{label:'Toggle Full Screen (F11)',accelerator:'F11',click:toggleFullscreen,visible:false}]
    :[{label:'Toggle Full Screen',accelerator:'F11',click:toggleFullscreen}]),
   {type:'separator'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},
   {type:'separator'},{label:'Developer Tools',accelerator:mac?'Alt+Cmd+I':'Ctrl+Alt+I',click:()=>win&&win.webContents.toggleDevTools()}]},
  // macOS: Minimize (Cmd+M), Zoom, Close Window (Cmd+W: the Game Files window, or the launcher, which quits the app)
  ...(mac?[{role:'window',submenu:[{role:'minimize'},{role:'zoom'},{type:'separator'},{role:'close'},{type:'separator'},{role:'front'}]}]:[]),
  {role:'help',label:'Help',submenu:[
   {label:'aao285.gg Website',click:()=>shell.openExternal('https://aao285.gg/')},
   {type:'separator'},
   {label:'Open Logs Folder',click:()=>shell.openPath(app.getPath('logs'))},
   {label:'Open Game Files Folder',click:()=>{fs.mkdirSync(gameFiles.dir,{recursive:true});shell.openPath(gameFiles.dir);}},
   ...(mac?[]:[{type:'separator'},updates,about])]}];
 Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
function showAbout(){
 const v=process.versions;
 dialog.showMessageBox(win||undefined,{type:'info',title:'About AAO285',icon:ICON,message:`AAO285 Desktop ${app.getVersion()}`,
  detail:[`Build ${BUILD.build}${BUILD.date?' ('+BUILD.date+')':''}`,`Server: ${START_URL}`,`Game files: ${gameFiles.dir}`,`Logs: ${app.getPath('logs')}`,'',
   `Electron ${v.electron} · Chromium ${v.chrome} · Node ${v.node}`,`${process.platform} ${process.arch}`,
   ...(macRuntime&&macRuntime.supported()?['',`Mac runtime: ${macRuntime.current()?macRuntime.current().version:'not installed'} (Wine 11.21 LGPL-2.1+, KosmicKrisp/Mesa MIT, DXVK zlib, MoltenVK Apache-2.0, wine-mono MIT/LGPL)`]:[]),
   '','Licences and source code of the bundled free software: Licences…'].join('\n'),buttons:['OK','Licences…'],defaultId:0,cancelId:0})
  .then(r=>{if(r.response===1)openLicenses();});
}
async function clearCache(){
 const r=await dialog.showMessageBox(win||undefined,{type:'question',title:'Clear cache',message:'What should be cleared?',
  detail:'Web cache: downloaded pages, scripts and images (safe).\nEverything: also the browser game cache (OPFS), settings stored by the page and your sign-in. Installed game files on disk are kept (Game > Game Files to remove them).',
  buttons:['Clear web cache','Clear everything','Cancel'],defaultId:0,cancelId:2});
 const ses=session.defaultSession;
 if(r.response===0){await ses.clearCache();await ses.clearCodeCaches({}).catch(()=>{});}
 else if(r.response===1){await ses.clearCache();await ses.clearStorageData();await ses.clearCodeCaches({}).catch(()=>{});}
 else return;
 log('cache cleared',r.response===1?'all':'web');if(win)win.loadURL(START_URL);
}
// Updates (updates.js): offered or required from latest.json; Windows downloads, verifies and starts the installer.
const checkForUpdates=interactive=>updates.check(interactive);

// ---------------- session ----------------
function setupSession(){
 const ses=session.defaultSession;
 // Chrome's user agent without the Electron token (Google refuses sign-in in "embedded browsers" it recognises).
 const ua=ses.getUserAgent().replace(/ Electron\/\S+/,'').replace(/ AAO285\/\S+/,'').replace(/ aao285-desktop\/\S+/,'');
 ses.setUserAgent(ua);app.userAgentFallback=ua;
 const own=o=>{try{return new URL(o).origin===APP_ORIGIN;}catch{return false;}};
 const ALLOW=new Set(['fullscreen','pointerLock','keyboardLock','clipboard-sanitized-write','clipboard-read','persistent-storage','storage-access','window-management','notifications','media','speaker-selection']);
 ses.setPermissionRequestHandler((wc,perm,cb,d)=>{const ok=own(d.requestingUrl||wc.getURL())&&ALLOW.has(perm)&&(perm!=='media'||!(d.mediaTypes||[]).includes('video'));
  if(!ok)log('permission denied',perm,d.requestingUrl);cb(ok);});
 ses.setPermissionCheckHandler((wc,perm,origin)=>own(origin)&&ALLOW.has(perm));
 ses.on('will-download',(e,item)=>log('download',item.getURL()));
 gameFiles=new GameFiles({dir:config.installDir(),origin:APP_ORIGIN+'/',fetch:(u,o)=>ses.fetch(u,{...o,bypassCustomProtocolHandlers:true}),preloadDir:preloadDir(),log});
 gameFiles.on('progress',s=>{if(installer&&!installer.isDestroyed())installer.webContents.send('files:progress',s);});
 gameFiles.on('changed',()=>{pushFilesState();const r=gameFiles.ready();if(r.ready&&win&&!win.isDestroyed())win.webContents.send('desktop:files-ready',true);});
 gameFiles.loadManifest().then(async s=>{log('files.json',Object.keys(s).length,'files; installed',gameFiles.summary().files);
  const t=Date.now();const r=await gameFiles.checkInstalled();if(r.checked)log('installed files checked with the server',r,Date.now()-t,'ms');}).catch(e=>log('game files check',String(e)));
 // --dev-override=/launcher/launcher.js=<file>[;<path>=<file>] (unpackaged runs only): try page changes against the live server.
 const overrides={};if(!app.isPackaged&&typeof config.flag('dev-override')==='string')for(const pair of config.flag('dev-override').split(';')){
  const i=pair.indexOf('=');if(i>0){overrides[pair.slice(0,i)]=path.resolve(pair.slice(i+1));log('dev override',pair.slice(0,i),'->',overrides[pair.slice(0,i)]);}}
 stats=protocol.install(ses,{appOrigin:APP_ORIGIN,gameFiles:()=>gameFiles,log,overrides});
 // Settings policy of the server (settings_policy.py): banned ini values come back set to their defaults and staff
 // get a report. An older server without /api/settings/check (404) or no network: the game starts unchecked.
 const check=async(files,stage)=>{const r=await ses.fetch(APP_ORIGIN+'/api/settings/check',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({files,stage,source:'desktop-'+process.platform}),bypassCustomProtocolHandlers:true});
  if(!r.ok){log('settings check: HTTP',r.status);return null;}return r.json();};
 macRuntime=new MacRuntime({userData:app.getPath('userData'),feed:String(config.flag('mac-runtime-feed')||config.flag('update-feed')||config.UPDATE_FEED),
  fetch:(u,o)=>ses.fetch(u,{...o,bypassCustomProtocolHandlers:true}),log,getEngine:()=>config.load().macEngine||''});
 setupMacRuntime();
 nativeGame=new NativeGame({gameDir:()=>gameFiles.dir,helper:HELPER,log,check,runner:macRuntime.supported()?macRuntime.runner():null});
 // PAC client (pac.js): GET without a body, POST JSON with one; the session cookie goes along.
 const fetchJson=async(p,body)=>{const r=await ses.fetch(APP_ORIGIN+p,body===undefined?{cache:'no-store',bypassCustomProtocolHandlers:true}
  :{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),bypassCustomProtocolHandlers:true});
  if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});return r.json();};
 pac=new Pac({gameDir:()=>gameFiles.dir,fetchJson,log,allowExtra:(rel,sha)=>rel==='System/d3d9.dll'&&!!macRuntime&&macRuntime.supported()&&sha===macRuntime.d3d9Sha256()});
 nativeGame.on('state',s=>{if((s.state==='joined'||s.state==='playing')&&nativeGame.info?.kind==='server')pac.watchGame(r=>{log('PAC ban while playing',JSON.stringify(r));nativeGame.close();
   if(win&&!win.isDestroyed())win.webContents.send('desktop:native',{state:'pac-ban',code:r.code,kind:s.kind});});
  if(s.state==='closed'||s.state==='failed')pac.stopWatch();});
 nativeGame.on('state',s=>{if(win&&!win.isDestroyed()){win.webContents.send('desktop:native',s);
  // back in the launcher when the game ends
  if(s.state==='closed'||s.state==='failed'){if(win.isMinimized())win.restore();win.show();win.focus();}}});
 nativeGame.on('state',s=>{if(s.state==='closed'&&macRuntime.supported()&&(s.crash||(s.code&&!s.reason)))offerBuiltin(s);});
 // CS2-style scoreboard over the original game (score-overlay.js): F1 while it is on a server. Off unless
 // --score-overlay: the owner wants the scoreboard inside the game, not over it (5 Nov; MAC builds the in-game one).
 // team voice push-to-talk from the native helper (V held while ArmyOps.exe is in front) -> the launcher page (voice.mjs)
 nativeGame.on('ptt',on=>{try{if(win&&!win.isDestroyed())win.webContents.send('desktop:ptt',!!on);}catch{}});
 ipcMain.on('desktop:mic-level',(e,v)=>{if(win&&e.sender===win.webContents)nativeGame.micLevel(v);});
 if(config.flag('score-overlay')){scoreOverlay=new ScoreOverlay({origin:APP_ORIGIN,log,preload:path.join(__dirname,'preload-overlay.js'),system:()=>nativeGame.system});
 nativeGame.on('state',s=>{if(s.state==='joined'&&nativeGame.info?.kind==='server')scoreOverlay.attach(nativeGame.info.host,nativeGame.info.port);
  if(s.state==='closed'||s.state==='failed')scoreOverlay.detach();});
 ipcMain.on('overlay:hide',e=>{if(scoreOverlay.owns(e.sender))scoreOverlay.hide();});}
}

// ---------------- Mac runtime (mac-native.js) ----------------
const sendPage=(ch,d)=>{if(win&&!win.isDestroyed())win.webContents.send(ch,d);};
// engine: 'original' (default once the runtime is installed) or 'builtin'; native = what the next Play starts
function engineInfo(){const m=macRuntime;const sup=!!(m&&m.supported());
 return {available:sup,installed:sup&&m.installed(),engine:sup?(config.load().macEngine==='builtin'?'builtin':'original'):(process.platform==='win32'?'original':'builtin'),
  native:useNative(),runtime:sup?m.summary().version:null,state:sup?m.state:null};}
function setEngine(v){v=v==='builtin'?'builtin':'original';if((config.load().macEngine||'original')===v)return;config.save({macEngine:v});log('engine set to',v);
 sendPage('desktop:engine',engineInfo());if(v==='original'&&macRuntime.supported()&&!macRuntime.installed())macRuntime.install();}
function setupMacRuntime(){
 if(!macRuntime.supported())return;
 macRuntime.on('progress',s=>{if(installer&&!installer.isDestroyed())installer.webContents.send('files:progress',{macRuntime:s});});
 macRuntime.on('installed',()=>sendPage('desktop:engine',engineInfo()));
 // a newer runtime listed in latest.json: download it in the background (the installed one keeps working until then)
 setTimeout(()=>macRuntime.readFeed().then(w=>{const c=macRuntime.current();log('mac runtime feed',w.version,c?'installed '+c.version:'not installed');
  if(c&&c.version!==w.version&&config.load().macEngine!=='builtin'&&!(nativeGame&&nativeGame.running()))macRuntime.install();}).catch(e=>log('mac runtime feed',String(e))),5000);
}
// Rosetta 2: asked only when it is missing; Apple's installer runs only after the player clicks
async function askRosetta(parent){
 if(await macRuntime.rosetta())return true;
 const r=await dialog.showMessageBox(parent||win||undefined,{type:'question',title:'Rosetta 2',message:'The original game needs Rosetta 2.',
  detail:'Rosetta 2 is Apple\'s free translator for Intel programs; the original America\'s Army (through the bundled Wine runtime) runs with it on Apple silicon.\n\nInstall it now? macOS shows Apple\'s licence and may ask for your password. You can also install it yourself in Terminal:\nsoftwareupdate --install-rosetta --agree-to-license\n\nOr play with the built-in engine, which needs nothing extra.',
  buttons:['Install Rosetta','Use the built-in engine','Cancel'],defaultId:0,cancelId:2,noLink:true});
 if(r.response===1){setEngine('builtin');return false;}
 if(r.response!==0)return false;
 const x=await macRuntime.installRosetta();
 if(!x.ok)await dialog.showMessageBox(parent||win||undefined,{type:'warning',title:'Rosetta 2',message:'Rosetta 2 could not be installed from here.',
  detail:'Open Terminal and run:\nsoftwareupdate --install-rosetta --agree-to-license\n\nThen press Play again.'+(x.output?'\n\n'+x.output:''),buttons:['OK']});
 return x.ok;
}
// before every original-game start on the Mac: Rosetta, then (first time) our own Wine prefix
async function macPrepare(){
 if(!(await askRosetta()))return {ok:false,error:'rosetta'};
 try{await macRuntime.ensurePrefix(()=>sendPage('desktop:native',{state:'mac-prefix'}));}
 catch(e){log('mac prefix failed',String(e));offerBuiltin({prefix:true,error:String(e.message||e)});return {ok:false,error:'prefix'};}
 return null;
}
// the original game crashed (or the runtime failed): say so and offer the built-in engine
async function offerBuiltin(s){
 if(!win||win.isDestroyed())return;
 const r=await dialog.showMessageBox(win,{type:'warning',title:'AAO285',message:s.prefix?'The Mac runtime could not be prepared.':'The original game closed unexpectedly.',
  detail:(s.prefix?s.error:`Exit code ${s.code}${s.crash?' (the game reported a crash)':''}. Logs: ${app.getPath('logs')}`)+'\n\nPlay with the built-in engine instead? You can switch back any time in Settings (Game engine) or Game > Game Files > Repair.',
  buttons:['Use the built-in engine','Keep the original game'],defaultId:0,cancelId:1,noLink:true});
 if(r.response===0)setEngine('builtin');
}
function openLicenses(){
 if(licenses&&!licenses.isDestroyed()){licenses.show();licenses.focus();return;}
 licenses=new BrowserWindow({width:720,height:640,show:false,backgroundColor:BG,title:'AAO285 – Licences',icon:ICON,autoHideMenuBar:true,webPreferences:{sandbox:true}});
 licenses.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);else if(url.startsWith('file:'))licenses.loadURL(url);return {action:'deny'};});
 licenses.webContents.on('will-navigate',(e,url)=>{if(/^https?:/.test(url)){e.preventDefault();shell.openExternal(url);}});
 licenses.loadFile(path.join(UI,'licenses.html'));licenses.once('ready-to-show',()=>licenses.show());licenses.on('closed',()=>{licenses=null;});
}

// ---------------- IPC ----------------
function setupIpc(){
 const fromApp=e=>{if(!win||e.sender!==win.webContents)return false;try{return new URL(e.senderFrame?.url||e.sender.getURL()).origin===APP_ORIGIN&&(!e.senderFrame||e.senderFrame===e.sender.mainFrame);}catch{return false;}};
 ipcMain.handle('desktop:info',()=>({version:app.getVersion(),build:BUILD.build,platform:process.platform,arch:process.arch,
  url:START_URL,fullscreen:!!(win&&win.isFullScreen()),gameFiles:gameFiles.summary(),
  native:useNative(),nativeState:nativeGame?nativeGame.state:'idle',soundModes:sound.modes(gameFiles.dir)}));
 ipcMain.on('desktop:native-sync',e=>{e.returnValue=useNative();});
 ipcMain.handle('desktop:toggle-fullscreen',e=>fromApp(e)?toggleFullscreen():false);
 ipcMain.handle('desktop:set-fullscreen',(e,on)=>{if(fromApp(e)&&win)win.setFullScreen(!!on);return !!on;});
 ipcMain.handle('desktop:open-installer',e=>{if(fromApp(e))openInstaller();});
 // The original game (Windows). The page passes what to start; the gate is checked here again.
 ipcMain.handle('desktop:play-native',async(e,o)=>{if(!fromApp(e))return {ok:false,error:'not allowed'};
  if(!gate.signedIn)return {ok:false,error:'signin'};const r=await autoUpdateFiles('join');if(!r.ready)return {ok:false,error:'files',files:r.files,need:r.need};
  const up=updates.required();if(up){updates.offer(up);return {ok:false,error:'update',version:up.version};}
  if(nativeGame.running())return {ok:false,error:'running'};
  if(macRuntime.supported()){const m=await macPrepare();if(m)return m;}
  // sound system (sound-system.js): the chosen OpenAL library becomes System\DefOpenAL32.dll before the PAC file check
  let snd={mode:'classic',env:{}};{const fl=o&&o.settings&&o.settings.flags||{};try{snd=sound.apply(gameFiles.dir,fl.sound,fl.soundOut,log);}catch(e){log('sound system',String(e));}}
  // PAC before the game: banned account or machine, then (servers) the game files.
  const st=await pac.status();
  if(st.banned)return {ok:false,error:'pac-banned',code:st.code,reason:st.reason};
  // account waiting for staff approval (or rejected): the server answers 403; no server join (training still works)
  if(o&&o.kind==='server'&&/HTTP 403/.test(String(st.error||'')))return {ok:false,error:'pac-banned',reason:'Your account is waiting for approval by the AAO285 staff.'};
  if(o&&o.kind==='server'){
   const send=(done,total)=>{if(win&&!win.isDestroyed())win.webContents.send('desktop:native',{state:'pac-check',done,total,kind:'server'});};
   let findings=[];try{findings=await pac.scanFiles(send);}catch(e){log('PAC files scan skipped',String(e));}
   if(findings.length){log('PAC files',JSON.stringify(findings.slice(0,10).map(f=>f.kind+' '+f.path)));const rep=await pac.report('files',findings,'start');
    if(rep.action==='block'||rep.action==='ban'){pacFindings=findings.filter(f=>f.kind==='modified'||f.kind==='extra-code');
     return {ok:false,error:'pac-'+rep.action,code:rep.code,files:pacFindings.slice(0,8).map(f=>f.path)};}}
  }
  return nativeGame.start({...(o||{}),name:o&&o.name||gate.name,env:snd.env});});
 // PAC "Repair": the files PAC blocked on are removed (only inside the game folder) and Game Files downloads the
 // originals again; extra code files are simply removed.
 ipcMain.handle('desktop:pac-repair',async e=>{if(!fromApp(e))return false;let n=0;
  for(const f of pacFindings){const full=gameFiles.safePath(f.path);if(!full)continue;try{fs.unlinkSync(full);n++;}catch{}delete gameFiles.index.files[f.path];gameFiles.checked.delete(f.path);}
  gameFiles._saveIndex();pacFindings=[];log('PAC repair: removed',n,'files');openInstaller();return n;});
 ipcMain.handle('desktop:close-native',e=>{if(fromApp(e))nativeGame.close();return true;});
 // Display modes of the primary screen ("WxH@Hz" list + "current WxH@Hz") from the native helper (Windows only; the
 // launcher's refresh rate and resolution pickers, owner 6 Nov 2026 OWNER-TASKS 33)
 ipcMain.handle('desktop:display-modes',async e=>{if(!fromApp(e)||process.platform!=='win32'||!fs.existsSync(nativeGame.helper))return null;
  try{const out=await new Promise((res,rej)=>require('child_process').execFile(nativeGame.helper,['--modes'],{timeout:5000,windowsHide:true},(err,so)=>err?rej(err):res(String(so))));
   const modes=[],cur=/^current (\d+x\d+@\d+)/m.exec(out);for(const m of out.matchAll(/^(\d+)x(\d+)@(\d+)$/gm))modes.push({w:+m[1],h:+m[2],hz:+m[3]});return {modes,current:cur?cur[1]:null};}
  catch(err){log('display modes',String(err));return null;}});
 ipcMain.handle('desktop:gate',(e,s)=>{if(fromApp(e))setGate(!!(s&&s.signedIn),s&&s.name);return true;});
 // Asked by the page before every game start: {ready, need (bytes), files (count still to install), signedIn}.
 ipcMain.handle('desktop:files-ready',async e=>{if(!fromApp(e))return {ready:false};const r=await autoUpdateFiles('play');
  if(!r.ready)log('play blocked: game files missing',r.files,'files',r.need,'bytes');
  // A required launcher update blocks every game start (built-in engine too) until it is installed.
  const up=updates.required();if(up){log('play blocked: update',up.version,'required');updates.offer(up);return {...r,ready:false,update:up.version,signedIn:gate.signedIn};}
  return {...r,signedIn:gate.signedIn};});
 // macOS: which engine plays (original game through the Mac runtime, or the built-in browser engine)
 ipcMain.on('desktop:engine-sync',e=>{e.returnValue=engineInfo();});
 ipcMain.handle('desktop:engine',()=>engineInfo());
 ipcMain.handle('desktop:set-engine',(e,v)=>{if(!fromApp(e))return engineInfo();setEngine(v);return engineInfo();});
 ipcMain.handle('desktop:update',e=>fromApp(e)&&updates.info?.newer?updates.offer(updates.info):false);
 ipcMain.handle('desktop:update-apply',e=>fromApp(e)?updates.apply():false);
 ipcMain.handle('desktop:update-status',e=>fromApp(e)?updates.status():null);
 const ui=e=>installer&&e.sender===installer.webContents;
 const guard=fn=>async(e,...a)=>{if(!ui(e))throw Error('not allowed');return fn(...a);};
 ipcMain.handle('files:state',guard(async()=>{if(!gameFiles.sizes)await gameFiles.loadManifest().catch(()=>{});
  if(macRuntime.supported()&&!macRuntime.wanted)await macRuntime.readFeed().catch(e=>log('mac runtime feed',String(e)));
  if(macRuntime.supported()&&macRuntime.rosettaOk===null)await macRuntime.rosetta();
  return {...gameFiles.summary(),macRuntime:macRuntime.supported()?macRuntime.summary():null,packs:gameFiles.packs(),free:await gameFiles.freeSpace(),manifest:!!gameFiles.sizes,signedIn:gate.signedIn,hooked:gate.hooked};}));
 // the Mac runtime installs with the game files (Apple silicon, unless the player chose the built-in engine)
 const withRuntime=()=>{if(macRuntime.supported()&&config.load().macEngine!=='builtin')macRuntime.install();};
 ipcMain.handle('files:install',guard(async ids=>{gameFiles.install(Array.isArray(ids)&&ids.length?ids.map(String):['full']).catch(e=>log('install',String(e)));withRuntime();return true;}));
 ipcMain.handle('files:pause',guard(async()=>{gameFiles.pause();macRuntime.pause();return true;}));
 ipcMain.handle('files:resume',guard(async()=>{gameFiles.resume()?.catch?.(e=>log('resume',String(e)));withRuntime();return true;}));
 ipcMain.handle('files:mac-install',guard(async()=>{macRuntime.install();return true;}));
 ipcMain.handle('files:mac-repair',guard(async()=>{if(nativeGame.running())return false;macRuntime.repair().catch(e=>log('mac runtime repair',String(e)));return true;}));
 ipcMain.handle('files:mac-rosetta',guard(async()=>askRosetta(installer)));
 ipcMain.handle('files:verify',guard(async()=>gameFiles.verify((i,n)=>installer&&installer.webContents.send('files:verify',{i,n}))));
 ipcMain.handle('files:remove',guard(async()=>{const r=await dialog.showMessageBox(installer,{type:'warning',message:'Remove all installed game files?',
  detail:gameFiles.dir,buttons:['Remove','Cancel'],defaultId:1,cancelId:1});if(r.response!==0)return false;await gameFiles.removeAll();return true;}));
 ipcMain.handle('files:choose-dir',guard(async()=>{
  const r=await dialog.showOpenDialog(installer,{title:'Choose where to install the game files',defaultPath:gameFiles.dir,properties:['openDirectory','createDirectory']});
  if(r.canceled||!r.filePaths[0])return null;let dir=r.filePaths[0];
  if(path.basename(dir)!=='AAO285 game files'&&!fs.existsSync(path.join(dir,'aao285-install.json')))dir=path.join(dir,'AAO285 game files');
  gameFiles.setDir(dir);config.save({installDir:dir});log('install dir',dir);return dir;}));
 ipcMain.handle('files:open-dir',guard(async()=>{fs.mkdirSync(gameFiles.dir,{recursive:true});shell.openPath(gameFiles.dir);}));
 ipcMain.handle('files:play',guard(async()=>{if(installer)installer.close();if(win){win.show();win.focus();}}));
}

// ---------------- start ----------------
app.on('second-instance',(e,argv)=>{const l=linkFrom(argv);if(l)return openLink(l);if(win){if(win.isMinimized())win.restore();win.show();win.focus();}});
// aao285:// links (desktop 0.1.9, owner 4 Nov): Join game in a web browser can open the installed app with
// aao285://join/<server address>; the app loads play.aao285.gg?server=<address>&join=1 and the page selects the server
// and joins it (natively, as the app's own Join game). Windows hands the link over as an argument (first start or
// second-instance), macOS through open-url. Only join links with a plain address are taken; while the game runs the
// link only brings the window to the front.
function linkFrom(argv){return (argv||[]).map(String).find(a=>/^aao285:/i.test(a))||null;}
function linkUrl(url){if(!url)return null;let s=String(url);try{s=decodeURIComponent(s);}catch{}
 const m=/^aao285:\/\/join\/([A-Za-z0-9.:_-]{3,64})\/?$/i.exec(s);if(!m){log('link ignored',s.slice(0,80));return null;}
 const u=new URL(START_URL);u.searchParams.set('server',m[1]);u.searchParams.set('join','1');return u.href;}
function openLink(url){if(!win){pendingLink=url;return;}
 if(win.isMinimized())win.restore();win.show();win.focus();
 if(nativeGame&&nativeGame.running()){log('link while the game runs: window to the front only');return;}
 const u=linkUrl(url);if(u){log('link: join',u);win.loadURL(u);}}
app.on('open-url',(e,url)=>{e.preventDefault();openLink(url);});
app.on('window-all-closed',()=>{if(gameFiles&&gameFiles.state==='running')gameFiles.pause();
 if(nativeGame&&nativeGame.running()){log('quit: closing the game first');nativeGame.once('state',()=>{});nativeGame.close();
  const t0=Date.now();const wait=setInterval(()=>{if(!nativeGame.running()||Date.now()-t0>15000){clearInterval(wait);app.quit();}},300);return;}
 app.quit();});
app.on('will-quit',()=>{try{globalShortcut.unregisterAll();}catch{}});
app.on('before-quit',()=>{updates.installOnQuit();if(gameFiles){if(gameFiles.state==='running')gameFiles.pause();gameFiles._saveIndex();}});
app.whenReady().then(async()=>{
 nativeTheme.themeSource='dark';
 log(`AAO285 ${app.getVersion()} (${BUILD.build}) Electron ${process.versions.electron} Chromium ${process.versions.chrome}`,process.platform,process.arch,'url',START_URL);
 if(process.platform==='darwin'&&!app.isPackaged)app.dock?.setIcon(ICON);
 setupSession();setupIpc();buildMenu();createSplash();createMain();
 if(!config.flag('no-update-check'))setTimeout(()=>updates.start(),8000);
 const script=config.flag('test-script');
 if(script&&!app.isPackaged){try{await require(path.resolve(String(script)))({app,win:()=>win,installer:()=>installer,openInstaller,gameFiles:()=>gameFiles,stats:()=>stats,log,config});}
  catch(e){log('test script failed',e);app.exit(1);}}
});
