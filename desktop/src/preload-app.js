// Preload for the launcher page (play.aao285.gg): a small, read-mostly bridge the page can detect.
//   window.aao285Desktop = {version, platform, isDesktop:true, info(), toggleFullscreen(), setFullscreen(on),
//                           openGameFiles(), onFullscreen(cb),
//                           gate({signedIn,name}), gameFilesReady(), onFilesReady(cb),
//                           native, playNative(o), closeNative(), onNative(cb), onPtt(cb)}
// Play gate: the page reports its sign-in state with gate() and calls gameFilesReady() before every game start;
// {ready:false} means the game files are not all installed (the page then opens Game Files instead of the game).
// It also marks <html data-desktop="1"> so the page's CSS can tell (nothing in the web launcher depends on it).
const {contextBridge,ipcRenderer}=require('electron');
const listeners=new Set();ipcRenderer.on('desktop:fullscreen',(e,on)=>{for(const cb of listeners)try{cb(!!on);}catch{}});
// Windows: games run as the original ArmyOps.exe; native:true tells the page before it starts anything.
const NATIVE=(()=>{try{return !!ipcRenderer.sendSync('desktop:native-sync');}catch{return false;}})();
const nativeListeners=new Set();ipcRenderer.on('desktop:native',(e,s)=>{for(const cb of nativeListeners)try{cb(s);}catch{}});
// macOS: {available (Apple silicon), installed (Mac runtime), engine:'original'|'builtin', native} (desktop/src/mac-native.js)
const ENGINE=(()=>{try{return ipcRenderer.sendSync('desktop:engine-sync')||null;}catch{return null;}})();
const readyListeners=new Set();ipcRenderer.on('desktop:files-ready',()=>{for(const cb of readyListeners)try{cb();}catch{}});
contextBridge.exposeInMainWorld('aao285Desktop',{
 isDesktop:true,platform:process.platform,
 info:()=>ipcRenderer.invoke('desktop:info'),
 toggleFullscreen:()=>ipcRenderer.invoke('desktop:toggle-fullscreen'),
 displayModes:()=>ipcRenderer.invoke('desktop:display-modes'),
 setFullscreen:on=>ipcRenderer.invoke('desktop:set-fullscreen',!!on),
 openGameFiles:()=>ipcRenderer.invoke('desktop:open-installer'),
 onFullscreen:cb=>{if(typeof cb==='function')listeners.add(cb);return ()=>listeners.delete(cb);},
 gate:s=>ipcRenderer.invoke('desktop:gate',{signedIn:!!(s&&s.signedIn),name:String((s&&s.name)||'')}),
 gameFilesReady:()=>ipcRenderer.invoke('desktop:files-ready'),
 onFilesReady:cb=>{if(typeof cb==='function')readyListeners.add(cb);return ()=>readyListeners.delete(cb);},
 // {kind:'server', host, port, password?, label} or {kind:'map', map, label} -> {ok, error?}; states via onNative:
 // starting, connecting, loading, joined, playing, failed {error, reason}, closed {reason}
 native:NATIVE,
 playNative:o=>ipcRenderer.invoke('desktop:play-native',o&&typeof o==='object'?{kind:String(o.kind||''),host:String(o.host||''),port:Number(o.port)||0,
  password:String(o.password||''),map:String(o.map||''),label:String(o.label||''),
  // {base:{'ArmyOps.ini','User.ini'} (the account's own files), set:[{file,section,key,value}]}
  settings:o.settings&&typeof o.settings==='object'?{base:o.settings.base&&typeof o.settings.base==='object'?
   Object.fromEntries(['ArmyOps.ini','User.ini'].filter(n=>typeof o.settings.base[n]==='string').map(n=>[n,o.settings.base[n].slice(0,512*1024)])):{},
   set:Array.isArray(o.settings.set)?o.settings.set.slice(0,64).map(s=>({file:String(s.file),section:String(s.section),key:String(s.key),value:String(s.value)})):[],
   // borderless display mode (was dropped here: --borderless never reached the helper) and the push-to-talk virtual key
   // sound system (sound-system.js): 'classic' | 'new', output 'headphones' | 'speakers'
   flags:{borderless:!!o.settings.flags?.borderless,ptt:Math.max(0,Math.min(255,Number(o.settings.flags?.ptt)|0)),
    sound:o.settings.flags?.sound==='new'?'new':'classic',soundOut:o.settings.flags?.soundOut==='speakers'?'speakers':'headphones'}}:null}:{}),
 // this app can switch the sound system (Settings > Audio shows the choice)
 soundSwitch:true,
 // own mic level 0-100 while you talk (voice.mjs) -> the in-game radio card's level bar (aao285-run.exe --mic-level)
 micLevel:v=>ipcRenderer.send('desktop:mic-level',Math.max(0,Math.min(100,Number(v)|0))),
 closeNative:()=>ipcRenderer.invoke('desktop:close-native'),
 // PAC: remove the files PAC blocked on and open Game Files to download the originals
 pacRepair:()=>ipcRenderer.invoke('desktop:pac-repair'),
 // launcher update: shows the update dialog again (required updates block play; gameFilesReady() then has update:'<version>')
 update:()=>ipcRenderer.invoke('desktop:update'),
 applyUpdate:()=>ipcRenderer.invoke('desktop:update-apply'),updateStatus:()=>ipcRenderer.invoke('desktop:update-status'),
 // silent update steps: {state:'waiting'|'downloading'|'installing'|'failed', version, progress?}
 onUpdate:cb=>{if(typeof cb!=='function')return ()=>{};const f=(e,s)=>{try{cb(s);}catch{}};ipcRenderer.on('desktop:update-state',f);return ()=>ipcRenderer.removeListener('desktop:update-state',f);},
 // Game engine on the Mac: engine (state at page load), engineState() -> Promise<same>, setEngine('original'|'builtin'),
 // onEngine(cb) when it changes (runtime installed, engine switched, crash fallback); native above follows it after a reload
 engine:ENGINE,
 engineState:()=>ipcRenderer.invoke('desktop:engine'),
 setEngine:v=>ipcRenderer.invoke('desktop:set-engine',v==='builtin'?'builtin':'original'),
 onEngine:cb=>{if(typeof cb!=='function')return ()=>{};const f=(e,s)=>{try{cb(s);}catch{}};ipcRenderer.on('desktop:engine',f);return ()=>ipcRenderer.removeListener('desktop:engine',f);},
 onNative:cb=>{if(typeof cb==='function')nativeListeners.add(cb);return ()=>nativeListeners.delete(cb);},
 // team voice push-to-talk while the original game is in front: cb(true) key down, cb(false) up
 onPtt:cb=>{if(typeof cb!=='function')return ()=>{};const f=(e,on)=>{try{cb(!!on);}catch{}};ipcRenderer.on('desktop:ptt',f);return ()=>ipcRenderer.removeListener('desktop:ptt',f);},
});
const mark=()=>{if(document.documentElement)document.documentElement.dataset.desktop='1';};
mark();window.addEventListener('DOMContentLoaded',mark);
