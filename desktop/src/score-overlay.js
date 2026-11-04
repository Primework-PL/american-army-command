// The CS2-style scoreboard over the original game (owner, 5 Nov 2026: "cs2 style scoreboard ma działać wszędzie").
// While ArmyOps.exe (Windows, or the Mac Wine runtime) is on a server, F1 shows play.aao285.gg/scoreboard-overlay.html
// in a transparent always-on-top window over the game and F1 / Esc hide it again: the same scoreboard.mjs and server
// data as in the browser game. F1 is taken from the game while it is on a server (like the browser game, where F1 opens
// ours instead of the 2.8.5 ScoreToggle).
//
// Full screen: a click on another window takes the focus and the original game minimises itself, so over a full-screen
// game the window never takes the focus and lets the mouse through (view only, like holding Tab in CS2). In a window
// (StartupFullscreen=False) it is a normal window: click a player for his card, Esc or Close goes back to the game.
const {BrowserWindow,globalShortcut,screen}=require('electron');
const fs=require('fs');const path=require('path');

class ScoreOverlay{
 constructor({origin,log,preload,system}){this.origin=origin;this.log=log||(()=>{});this.preload=preload;this.system=system;this.win=null;this.target=null;this.keys=false;}
 // ArmyOps.ini [WinDrv.WindowsClient] StartupFullscreen (the launcher writes it before the start)
 fullscreen(){try{const t=fs.readFileSync(path.join(this.system(),'ArmyOps.ini'),'latin1');
  const m=/^\[WinDrv\.WindowsClient\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/mi.exec(t);const v=m&&/^StartupFullscreen\s*=\s*(\w+)/mi.exec(m[1]);return !v||/^true$/i.test(v[1]);}
  catch{return true;}}
 // the game joined a server: F1 works from now on
 attach(host,port){this.detach();this.target=`${host}:${port}`;this.interactive=!this.fullscreen();
  try{this.keys=globalShortcut.register('F1',()=>this.toggle());if(!this.keys)this.log('scoreboard overlay: F1 is taken by another program');}
  catch(e){this.log('scoreboard overlay: F1',String(e));}
  this.log('scoreboard overlay ready for',this.target,this.interactive?'(windowed game: interactive)':'(full-screen game: view only)');}
 detach(){if(this.keys){try{globalShortcut.unregister('F1');}catch{}this.keys=false;}this._esc(false);
  if(this.win&&!this.win.isDestroyed())this.win.destroy();this.win=null;this.target=null;}
 _esc(on){try{if(on&&!this.escOn)this.escOn=globalShortcut.register('Escape',()=>this.hide());else if(!on&&this.escOn){globalShortcut.unregister('Escape');this.escOn=false;}}catch{}}
 _create(){
  const d=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;
  const w=this.win=new BrowserWindow({x:d.x,y:d.y,width:d.width,height:d.height,frame:false,transparent:true,backgroundColor:'#00000000',hasShadow:false,
   resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,show:false,alwaysOnTop:true,
   focusable:this.interactive,title:'AAO285 Scoreboard',
   webPreferences:{preload:this.preload,sandbox:true,contextIsolation:true}});
  w.setAlwaysOnTop(true,'screen-saver');
  if(process.platform==='darwin')w.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true});
  if(!this.interactive)w.setIgnoreMouseEvents(true);
  // only our own page; links (a player's profile) never open inside it
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  w.webContents.on('will-navigate',e=>e.preventDefault());
  w.on('closed',()=>{if(this.win===w)this.win=null;});
  this.ready=new Promise(res=>w.webContents.once('did-finish-load',res));
  w.loadURL(this.origin+'/scoreboard-overlay.html?native='+encodeURIComponent(this.target)+(this.interactive?'':'&view=1')).catch(e=>this.log('scoreboard overlay load',String(e)));
  return w;}
 async show(){if(!this.target)return;const w=this.win&&!this.win.isDestroyed()?this.win:this._create();await this.ready;if(w.isDestroyed())return;
  const d=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds;w.setBounds(d);
  w.webContents.send('overlay:open');if(this.interactive){w.show();w.focus();}else w.showInactive();w.moveTop();this._esc(true);}
 hide(){this._esc(false);const w=this.win;if(!w||w.isDestroyed()||!w.isVisible())return;w.webContents.send('overlay:close');w.hide();}
 toggle(){const w=this.win;if(w&&!w.isDestroyed()&&w.isVisible())this.hide();else this.show().catch(e=>this.log('scoreboard overlay',String(e)));}
 // from the page: Close / Esc inside the window
 owns(sender){return !!(this.win&&!this.win.isDestroyed()&&sender===this.win.webContents);}
}
module.exports={ScoreOverlay};
