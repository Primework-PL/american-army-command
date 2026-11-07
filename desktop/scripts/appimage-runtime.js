// After `electron-builder --linux AppImage`: swaps the AppImage runtime (the small ELF in front of the squashfs image)
// for the static type2 runtime from https://github.com/AppImage/type2-runtime (build/appimage-runtime-x86_64).
// Why (7 Nov 2026, Linux test bench on Ubuntu 24.04): electron-builder's runtime dlopens libfuse.so.2, and libfuse2
// is NOT installed on Ubuntu 22.04+/24.04, Fedora, SteamOS... so the shipped AppImage printed
// "dlopen(): error loading libfuse.so.2 / AppImages require FUSE to run" and never started. The static runtime needs
// only the kernel's /dev/fuse + fusermount3 (fuse3, installed by default), and extracts itself when even that is missing.
// Also zips the AppImage with its executable bit kept (Downloads page) and prints both SHA-256 for latest.json.
const fs=require('fs');const path=require('path');const crypto=require('crypto');const {execFileSync}=require('child_process');
const RUNTIME=path.resolve(__dirname,'../build/appimage-runtime-x86_64');
// SHA-256 of the committed runtime (type2-runtime "continuous", 2026-10-19); update together with the file
const RUNTIME_SHA='617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
// end of the ELF (section header table end) = start of the squashfs payload, like `--appimage-offset`
function elfEnd(b){
 if(b.readUInt32BE(0)!==0x7f454c46||b[4]!==2)throw Error('not an ELF64 file');
 const le=b[5]===1;const shoff=le?b.readBigUInt64LE(0x28):b.readBigUInt64BE(0x28);
 const shentsize=le?b.readUInt16LE(0x3a):b.readUInt16BE(0x3a);const shnum=le?b.readUInt16LE(0x3c):b.readUInt16BE(0x3c);
 return Number(shoff)+shentsize*shnum;
}
function main(){
 const dist=path.resolve(__dirname,'../dist');const version=require('../package.json').version;
 const name=`AAO285-${version}-linux-x86_64.AppImage`;const file=path.join(dist,name);if(!fs.existsSync(file))throw Error('no '+file);
 const runtime=fs.readFileSync(RUNTIME);if(sha(runtime)!==RUNTIME_SHA)throw Error('build/appimage-runtime-x86_64 does not match RUNTIME_SHA');
 const old=fs.readFileSync(file);const off=elfEnd(old);
 if(old.toString('latin1',off,off+4)!=='hsqs')throw Error('no squashfs at offset '+off);
 // already swapped (same runtime)? then only re-zip
 if(old.length>=runtime.length&&old.subarray(0,runtime.length).equals(runtime))console.log('  • runtime already static');
 else{const out=Buffer.concat([runtime,old.subarray(off)]);fs.writeFileSync(file,out,{mode:0o755});
  console.log(`  • AppImage runtime swapped: ${off} B (libfuse2) -> ${runtime.length} B static, ${out.length} B total`);}
 fs.chmodSync(file,0o755);
 const zip=file.replace(/\.AppImage$/,'.zip');try{fs.unlinkSync(zip);}catch{}
 execFileSync('zip',['-X','-j','-q',zip,file],{stdio:'inherit'});
 console.log(`  • ${path.basename(file)}  ${sha(fs.readFileSync(file))}`);
 console.log(`  • ${path.basename(zip)}  ${sha(fs.readFileSync(zip))}`);
}
if(require.main===module)main();
module.exports={elfEnd};
