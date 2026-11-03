// Preload for the launcher page (play.aao285.gg): a small, read-mostly bridge the page can detect.
//   window.aao285Desktop = {version, platform, isDesktop:true, info(), toggleFullscreen(), setFullscreen(on),
//                           openGameFiles(), onFullscreen(cb),
//                           gate({signedIn,name}), gameFilesReady(), onFilesReady(cb)}
// Play gate: the page reports its sign-in state with gate() and calls gameFilesReady() before every game start;
// {ready:false} means the game files are not all installed (the page then opens Game Files instead of the game).
// It also marks <html data-desktop="1"> so the page's CSS can tell (nothing in the web launcher depends on it).
const {contextBridge,ipcRenderer}=require('electron');
const listeners=new Set();ipcRenderer.on('desktop:fullscreen',(e,on)=>{for(const cb of listeners)try{cb(!!on);}catch{}});
const readyListeners=new Set();ipcRenderer.on('desktop:files-ready',()=>{for(const cb of readyListeners)try{cb();}catch{}});
contextBridge.exposeInMainWorld('aao285Desktop',{
 isDesktop:true,platform:process.platform,
 info:()=>ipcRenderer.invoke('desktop:info'),
 toggleFullscreen:()=>ipcRenderer.invoke('desktop:toggle-fullscreen'),
 setFullscreen:on=>ipcRenderer.invoke('desktop:set-fullscreen',!!on),
 openGameFiles:()=>ipcRenderer.invoke('desktop:open-installer'),
 onFullscreen:cb=>{if(typeof cb==='function')listeners.add(cb);return ()=>listeners.delete(cb);},
 gate:s=>ipcRenderer.invoke('desktop:gate',{signedIn:!!(s&&s.signedIn),name:String((s&&s.name)||'')}),
 gameFilesReady:()=>ipcRenderer.invoke('desktop:files-ready'),
 onFilesReady:cb=>{if(typeof cb==='function')readyListeners.add(cb);return ()=>readyListeners.delete(cb);},
});
const mark=()=>{if(document.documentElement)document.documentElement.dataset.desktop='1';};
mark();window.addEventListener('DOMContentLoaded',mark);
