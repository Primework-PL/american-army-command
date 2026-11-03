// electron-builder afterPack: ad-hoc signs the macOS app (codesign --sign -). Without a Developer ID the build is
// unsigned, but Apple silicon refuses to start an app whose signature no longer matches its files ("is damaged"),
// and packaging changed Electron's files. Ad-hoc keeps it valid; Gatekeeper still asks once (see README).
const {execFileSync}=require('child_process');const path=require('path');
exports.default=async ctx=>{
 if(ctx.electronPlatformName!=='darwin')return;
 const app=path.join(ctx.appOutDir,ctx.packager.appInfo.productFilename+'.app');
 execFileSync('codesign',['--force','--deep','--sign','-',app],{stdio:'inherit'});
 execFileSync('codesign',['--verify','--deep','--strict',app],{stdio:'inherit'});
 console.log('  • ad-hoc signed',app);
};
