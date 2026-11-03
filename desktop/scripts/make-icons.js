// Builds the app icons from the AAO285 emblem: build/icon.icns (macOS, sips + iconutil), build/icon.ico (Windows,
// PNG-in-ICO written here), build/icon.png (512). Run on macOS: npm run icons. Outputs are committed.
const {execFileSync}=require('child_process');const fs=require('fs');const os=require('os');const path=require('path');
const SRC=path.resolve(__dirname,'../../work/input-probe/launcher/assets/img/icon-512.png');
const OUT=path.resolve(__dirname,'../build');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aao-icons-'));
const resize=(size,file)=>execFileSync('sips',['-z',String(size),String(size),SRC,'--out',file],{stdio:'ignore'});
fs.mkdirSync(OUT,{recursive:true});fs.copyFileSync(SRC,path.join(OUT,'icon.png'));
const set=path.join(tmp,'icon.iconset');fs.mkdirSync(set);
for(const s of [16,32,128,256,512]){resize(s,path.join(set,`icon_${s}x${s}.png`));resize(Math.min(s*2,1024),path.join(set,`icon_${s}x${s}@2x.png`));}
execFileSync('iconutil',['-c','icns',set,'-o',path.join(OUT,'icon.icns')]);
const sizes=[16,24,32,48,64,128,256];const pngs=sizes.map(s=>{const f=path.join(tmp,`ico-${s}.png`);resize(s,f);return fs.readFileSync(f);});
const head=Buffer.alloc(6);head.writeUInt16LE(0,0);head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);
let offset=6+16*sizes.length;const dir=sizes.map((s,i)=>{const e=Buffer.alloc(16);e[0]=s>=256?0:s;e[1]=s>=256?0:s;e.writeUInt16LE(1,4);e.writeUInt16LE(32,6);
 e.writeUInt32LE(pngs[i].length,8);e.writeUInt32LE(offset,12);offset+=pngs[i].length;return e;});
fs.writeFileSync(path.join(OUT,'icon.ico'),Buffer.concat([head,...dir,...pngs]));
fs.rmSync(tmp,{recursive:true,force:true});console.log('icons written to',OUT);
