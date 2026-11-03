// Preload for the launcher page (play.aao285.gg): a small, read-mostly bridge the page can detect.
//   window.aao285Desktop = {version, platform, isDesktop:true, info(), toggleFullscreen(), setFullscreen(on),
//                           openGameFiles(), onFullscreen(cb)}
// It also marks <html data-desktop="1"> so the page's CSS can tell (nothing in the web launcher depends on it).
const {contextBridge,ipcRenderer}=require('electron');
const listeners=new Set();ipcRenderer.on('desktop:fullscreen',(e,on)=>{for(const cb of listeners)try{cb(!!on);}catch{}});
contextBridge.exposeInMainWorld('aao285Desktop',{
 isDesktop:true,platform:process.platform,
 info:()=>ipcRenderer.invoke('desktop:info'),
 toggleFullscreen:()=>ipcRenderer.invoke('desktop:toggle-fullscreen'),
 setFullscreen:on=>ipcRenderer.invoke('desktop:set-fullscreen',!!on),
 openGameFiles:()=>ipcRenderer.invoke('desktop:open-installer'),
 onFullscreen:cb=>{if(typeof cb==='function')listeners.add(cb);return ()=>listeners.delete(cb);},
});
const mark=()=>{if(document.documentElement)document.documentElement.dataset.desktop='1';};
mark();window.addEventListener('DOMContentLoaded',mark);
