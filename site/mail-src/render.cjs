// Builds the pictures the AAO285 emails load from https://aao285.gg/assets/mail/ (mail_templates.py):
// band.jpg (header picture), logo.png, icon.png and the social icons as PNG (mail clients do not show SVG).
// Sources: site/mail-src/src/ (band.png, logo.png, icon.png, the original base64 pictures of the template set) and
// site/mail-src/social/*.svg. Runs with the desktop app's Electron:
//   Windows: desktop\node_modules\electron\dist\electron.exe site\mail-src\render.cjs
//   macOS:   desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron site/mail-src/render.cjs
const {app,BrowserWindow,nativeImage}=require('electron');const fs=require('fs');const path=require('path');
const SRC=path.join(__dirname,'src');const SOCIAL=path.join(__dirname,'social');const OUT=path.join(__dirname,'..','assets','mail');
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 try{
  fs.mkdirSync(OUT,{recursive:true});
  const img=n=>nativeImage.createFromPath(path.join(SRC,n));
  // 2x pictures for sharp mail on high-DPI screens, small files (Gmail clips big messages, slow mobile data)
  fs.writeFileSync(path.join(OUT,'band.jpg'),img('band.png').resize({width:1200,quality:'best'}).toJPEG(78));
  fs.writeFileSync(path.join(OUT,'logo.png'),img('logo.png').resize({width:480,quality:'best'}).toPNG());
  fs.writeFileSync(path.join(OUT,'icon.png'),img('icon.png').resize({width:128,quality:'best'}).toPNG());
  const win=new BrowserWindow({width:64,height:64,useContentSize:true,show:false,transparent:true,frame:false,webPreferences:{offscreen:true}});
  for(const f of fs.readdirSync(SOCIAL).filter(f=>f.endsWith('.svg'))){
   const svg=fs.readFileSync(path.join(SOCIAL,f),'utf8');
   await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(`<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="44" height="44" style="display:block;margin:10px"></body></html>`));
   await new Promise(r=>setTimeout(r,300));
   const shot=await win.webContents.capturePage({x:10,y:10,width:44,height:44});
   fs.writeFileSync(path.join(OUT,f.replace('.svg','.png')),shot.resize({width:44,height:44}).toPNG());
  }
  for(const f of fs.readdirSync(OUT))console.log(f,fs.statSync(path.join(OUT,f)).size);
 }catch(e){console.error('render failed',e);process.exitCode=1;}
 app.quit();
});
