// AAO285 desktop launcher: play.aao285.gg in its own window (1:1 the web launcher), with the game files installed on
// disk and served to the page from there. See desktop/README.md.
const {app,BrowserWindow,Menu,ipcMain,dialog,shell,session,nativeTheme,net,screen}=require('electron');
const fs=require('fs');const path=require('path');
const config=require('./config');const {log}=require('./log');const {GameFiles}=require('./game-files');const protocol=require('./protocol');
const {NativeGame}=require('./native-game');const {Pac}=require('./pac');const {Updates}=require('./updates');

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
// Dual-GPU Macs: use the discrete GPU for the game. WebGPU itself is on by default in Electron (Chromium) on macOS
// and Windows; --unsafe-webgpu turns it on where Chromium still keeps it behind a flag (Linux).
app.commandLine.appendSwitch('force_high_performance_gpu');
if(config.flag('unsafe-webgpu')||process.platform==='linux')app.commandLine.appendSwitch('enable-unsafe-webgpu');
app.setAppLogsPath(path.join(app.getPath('userData'),'logs'));

let win=null,splash=null,installer=null,gameFiles=null,stats=null,nativeGame=null,pac=null,pacFindings=[];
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
 log('loading',START_URL);win.loadURL(START_URL);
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
const useNative=()=>process.platform==='win32'&&!config.flag('no-native')&&fs.existsSync(HELPER);
async function filesReady(){if(!gameFiles.sizes)await gameFiles.loadManifest().catch(()=>{});return gameFiles.ready();}
function pushFilesState(){if(installer&&!installer.isDestroyed())installer.webContents.send('files:progress',{...gameFiles.summary(),signedIn:gate.signedIn});}
async function setGate(signedIn,name){
 const was=gate.signedIn;gate.hooked=true;gate.signedIn=!!signedIn;gate.name=signedIn?String(name||'').slice(0,40):'';
 if(was!==gate.signedIn)log('gate: signed',gate.signedIn?'in as '+gate.name:'out');
 pushFilesState();
 // Just signed in (or already signed in when the app starts) and files missing: the Game Files window comes up.
 if(gate.signedIn&&!was&&!(await filesReady()).ready)setTimeout(openInstaller,600);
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
   `Electron ${v.electron} · Chromium ${v.chrome} · Node ${v.node}`,`${process.platform} ${process.arch}`].join('\n'),buttons:['OK']});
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
 nativeGame=new NativeGame({gameDir:()=>gameFiles.dir,helper:HELPER,log,check});
 // PAC client (pac.js): GET without a body, POST JSON with one; the session cookie goes along.
 const fetchJson=async(p,body)=>{const r=await ses.fetch(APP_ORIGIN+p,body===undefined?{cache:'no-store',bypassCustomProtocolHandlers:true}
  :{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),bypassCustomProtocolHandlers:true});
  if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});return r.json();};
 pac=new Pac({gameDir:()=>gameFiles.dir,fetchJson,log});
 nativeGame.on('state',s=>{if((s.state==='joined'||s.state==='playing')&&nativeGame.info?.kind==='server')pac.watchGame(r=>{log('PAC ban while playing',JSON.stringify(r));nativeGame.close();
   if(win&&!win.isDestroyed())win.webContents.send('desktop:native',{state:'pac-ban',code:r.code,kind:s.kind});});
  if(s.state==='closed'||s.state==='failed')pac.stopWatch();});
 nativeGame.on('state',s=>{if(win&&!win.isDestroyed()){win.webContents.send('desktop:native',s);
  // back in the launcher when the game ends
  if(s.state==='closed'||s.state==='failed'){if(win.isMinimized())win.restore();win.show();win.focus();}}});
}

// ---------------- IPC ----------------
function setupIpc(){
 const fromApp=e=>{if(!win||e.sender!==win.webContents)return false;try{return new URL(e.senderFrame?.url||e.sender.getURL()).origin===APP_ORIGIN&&(!e.senderFrame||e.senderFrame===e.sender.mainFrame);}catch{return false;}};
 ipcMain.handle('desktop:info',()=>({version:app.getVersion(),build:BUILD.build,platform:process.platform,arch:process.arch,
  url:START_URL,fullscreen:!!(win&&win.isFullScreen()),gameFiles:gameFiles.summary(),
  native:useNative(),nativeState:nativeGame?nativeGame.state:'idle'}));
 ipcMain.on('desktop:native-sync',e=>{e.returnValue=useNative();});
 ipcMain.handle('desktop:toggle-fullscreen',e=>fromApp(e)?toggleFullscreen():false);
 ipcMain.handle('desktop:set-fullscreen',(e,on)=>{if(fromApp(e)&&win)win.setFullScreen(!!on);return !!on;});
 ipcMain.handle('desktop:open-installer',e=>{if(fromApp(e))openInstaller();});
 // The original game (Windows). The page passes what to start; the gate is checked here again.
 ipcMain.handle('desktop:play-native',async(e,o)=>{if(!fromApp(e))return {ok:false,error:'not allowed'};
  if(!gate.signedIn)return {ok:false,error:'signin'};const r=await filesReady();if(!r.ready)return {ok:false,error:'files',files:r.files,need:r.need};
  const up=updates.required();if(up){updates.offer(up);return {ok:false,error:'update',version:up.version};}
  if(nativeGame.running())return {ok:false,error:'running'};
  // PAC before the game: banned account or machine, then (servers) the game files.
  const st=await pac.status();
  if(st.banned)return {ok:false,error:'pac-banned',code:st.code,reason:st.reason};
  if(o&&o.kind==='server'){
   const send=(done,total)=>{if(win&&!win.isDestroyed())win.webContents.send('desktop:native',{state:'pac-check',done,total,kind:'server'});};
   let findings=[];try{findings=await pac.scanFiles(send);}catch(e){log('PAC files scan skipped',String(e));}
   if(findings.length){log('PAC files',JSON.stringify(findings.slice(0,10).map(f=>f.kind+' '+f.path)));const rep=await pac.report('files',findings,'start');
    if(rep.action==='block'||rep.action==='ban'){pacFindings=findings.filter(f=>f.kind==='modified'||f.kind==='extra-code');
     return {ok:false,error:'pac-'+rep.action,code:rep.code,files:pacFindings.slice(0,8).map(f=>f.path)};}}
  }
  return nativeGame.start({...(o||{}),name:o&&o.name||gate.name});});
 // PAC "Repair": the files PAC blocked on are removed (only inside the game folder) and Game Files downloads the
 // originals again; extra code files are simply removed.
 ipcMain.handle('desktop:pac-repair',async e=>{if(!fromApp(e))return false;let n=0;
  for(const f of pacFindings){const full=gameFiles.safePath(f.path);if(!full)continue;try{fs.unlinkSync(full);n++;}catch{}delete gameFiles.index.files[f.path];gameFiles.checked.delete(f.path);}
  gameFiles._saveIndex();pacFindings=[];log('PAC repair: removed',n,'files');openInstaller();return n;});
 ipcMain.handle('desktop:close-native',e=>{if(fromApp(e))nativeGame.close();return true;});
 ipcMain.handle('desktop:gate',(e,s)=>{if(fromApp(e))setGate(!!(s&&s.signedIn),s&&s.name);return true;});
 // Asked by the page before every game start: {ready, need (bytes), files (count still to install), signedIn}.
 ipcMain.handle('desktop:files-ready',async e=>{if(!fromApp(e))return {ready:false};const r=await filesReady();
  if(!r.ready)log('play blocked: game files missing',r.files,'files',r.need,'bytes');
  // A required launcher update blocks every game start (built-in engine too) until it is installed.
  const up=updates.required();if(up){log('play blocked: update',up.version,'required');updates.offer(up);return {...r,ready:false,update:up.version,signedIn:gate.signedIn};}
  return {...r,signedIn:gate.signedIn};});
 ipcMain.handle('desktop:update',e=>fromApp(e)&&updates.info?.newer?updates.offer(updates.info):false);
 const ui=e=>installer&&e.sender===installer.webContents;
 const guard=fn=>async(e,...a)=>{if(!ui(e))throw Error('not allowed');return fn(...a);};
 ipcMain.handle('files:state',guard(async()=>{if(!gameFiles.sizes)await gameFiles.loadManifest().catch(()=>{});
  return {...gameFiles.summary(),packs:gameFiles.packs(),free:await gameFiles.freeSpace(),manifest:!!gameFiles.sizes,signedIn:gate.signedIn,hooked:gate.hooked};}));
 ipcMain.handle('files:install',guard(async ids=>{gameFiles.install(Array.isArray(ids)&&ids.length?ids.map(String):['full']).catch(e=>log('install',String(e)));return true;}));
 ipcMain.handle('files:pause',guard(async()=>{gameFiles.pause();return true;}));
 ipcMain.handle('files:resume',guard(async()=>{gameFiles.resume()?.catch?.(e=>log('resume',String(e)));return true;}));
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
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();}});
app.on('window-all-closed',()=>{if(gameFiles&&gameFiles.state==='running')gameFiles.pause();
 if(nativeGame&&nativeGame.running()){log('quit: closing the game first');nativeGame.once('state',()=>{});nativeGame.close();
  const t0=Date.now();const wait=setInterval(()=>{if(!nativeGame.running()||Date.now()-t0>15000){clearInterval(wait);app.quit();}},300);return;}
 app.quit();});
app.on('before-quit',()=>{if(gameFiles){if(gameFiles.state==='running')gameFiles.pause();gameFiles._saveIndex();}});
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
