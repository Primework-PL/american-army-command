// Renders the share images (Open Graph / Twitter, 1200x630) from site/og-src/*.html into site/assets/og/*.jpg.
// Runs with the desktop app's Electron (no browser automation needed):
//   Windows: desktop\node_modules\electron\dist\electron.exe site\og-src\render.cjs
//   macOS:   desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron site/og-src/render.cjs
// After a change, bump ?v= of the og:image URLs in the pages so social sites fetch the new picture.
const {app,BrowserWindow}=require('electron');const fs=require('fs');const path=require('path');
const SRC=__dirname;const OUT=path.join(__dirname,'..','assets','og');const PAGES=process.argv.slice(2).filter(a=>/^[a-z]+$/.test(a));
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 const win=new BrowserWindow({width:1200,height:630,useContentSize:true,show:false,webPreferences:{offscreen:true}});
 try{
  for(const name of PAGES.length?PAGES:['home','play','tracker','download']){
   await win.loadFile(path.join(SRC,name+'.html'));win.webContents.setZoomFactor(1);
   // fonts and every picture loaded before the shot
   await win.webContents.executeJavaScript(`Promise.all([document.fonts.ready,...[...document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;}))]).then(()=>new Promise(r=>setTimeout(r,400)))`);
   let img=await win.webContents.capturePage({x:0,y:0,width:1200,height:630});
   const s=img.getSize();if(s.width!==1200||s.height!==630)img=img.resize({width:1200,height:630,quality:'best'});
   fs.writeFileSync(path.join(OUT,name+'.jpg'),img.toJPEG(88));console.log('wrote',name+'.jpg',s.width+'x'+s.height);
  }
 }catch(e){console.error('render failed',e);process.exitCode=1;}
 app.quit();
});
