// Renders the itch.io page graphics from site/itch-src/*.html into site/assets/itch/*.png at 2x (sharp on HiDPI).
// Each page states its CSS size in <body data-w data-h>. Same approach as site/og-src/render.cjs.
//   Windows: desktop\node_modules\electron\dist\electron.exe site\itch-src\render.cjs [name ...]
const {app,BrowserWindow}=require('electron');const fs=require('fs');const path=require('path');
const SRC=__dirname;const OUT=path.join(__dirname,'..','assets','itch');const SCALE=2;
const ARGS=process.argv.slice(2).filter(a=>/^[a-z-]+$/.test(a));
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 fs.mkdirSync(OUT,{recursive:true});
 const names=ARGS.length?ARGS:fs.readdirSync(SRC).filter(f=>f.endsWith('.html')).map(f=>f.slice(0,-5));
 const win=new BrowserWindow({width:800,height:600,useContentSize:true,show:false,webPreferences:{offscreen:true}});
 for(const name of names){
  try{
   await win.loadFile(path.join(SRC,name+'.html'));
   const [w,h]=await win.webContents.executeJavaScript(`[+document.body.dataset.w,+document.body.dataset.h]`);
   // 2x: a window twice the size with the page zoomed 2x (offscreen capture ignores the device scale factor)
   win.setContentSize(w*SCALE,h*SCALE);win.webContents.setZoomFactor(SCALE);
   await win.webContents.executeJavaScript(`Promise.all([document.fonts.ready,...[...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;}))]).then(()=>new Promise(r=>setTimeout(r,700)))`);
   let img=await win.webContents.capturePage({x:0,y:0,width:w*SCALE,height:h*SCALE});
   const s=img.getSize();if(s.width!==w*SCALE||s.height!==h*SCALE)img=img.resize({width:w*SCALE,height:h*SCALE,quality:'best'});
   fs.writeFileSync(path.join(OUT,name+'.png'),img.toPNG());console.log('wrote',name+'.png',s.width+'x'+s.height);
  }catch(e){console.error('render failed',name,String(e));process.exitCode=1;}
 }
 win.destroy();
 app.quit();
});
