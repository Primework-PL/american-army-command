// Preload for the scoreboard window over the original game (score-overlay.js, play.aao285.gg/scoreboard-overlay.html).
// An open that arrives before the page has registered (it still loads its texts) is kept and delivered on onOpen.
const {contextBridge,ipcRenderer}=require('electron');
let openCb=null,closeCb=null,pending=false;
ipcRenderer.on('overlay:open',()=>{if(openCb)openCb();else pending=true;});
ipcRenderer.on('overlay:close',()=>{pending=false;if(closeCb)closeCb();});
contextBridge.exposeInMainWorld('aaoOverlay',{
 onOpen:cb=>{if(typeof cb!=='function')return;openCb=cb;if(pending){pending=false;cb();}},
 onClose:cb=>{if(typeof cb==='function')closeCb=cb;},
 close:()=>ipcRenderer.send('overlay:hide'),
});
