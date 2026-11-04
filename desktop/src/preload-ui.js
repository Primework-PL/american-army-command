// Preload for the app's own local pages (splash, game files installer): a whitelisted IPC bridge.
const {contextBridge,ipcRenderer}=require('electron');
const INVOKE=new Set(['files:state','files:install','files:pause','files:resume','files:verify','files:remove','files:choose-dir','files:open-dir','files:play','files:mac-install','files:mac-repair','files:mac-rosetta']);
const EVENTS=new Set(['status','files:progress','files:verify']);
contextBridge.exposeInMainWorld('aao',{
 invoke:(ch,...a)=>INVOKE.has(ch)?ipcRenderer.invoke(ch,...a):Promise.reject(Error('channel')),
 on:(ch,cb)=>{if(EVENTS.has(ch))ipcRenderer.on(ch,(e,d)=>cb(d));},
});
