// Builds desktop/native/aao285-run.exe from aao285-run.cs with the C# compiler of the .NET Framework that ships with
// Windows (no SDK needed). On macOS/Linux the committed exe is used as it is (the Windows zip still gets it).
const fs=require('fs');const path=require('path');const {execFileSync}=require('child_process');
const dir=path.resolve(__dirname,'../native');const src=path.join(dir,'aao285-run.cs');const out=path.join(dir,'aao285-run.exe');
if(process.platform!=='win32'){console.log(fs.existsSync(out)?'aao285-run.exe: using the committed build':'aao285-run.exe missing: build it on Windows (npm run native)');process.exit(0);}
const csc=['Framework64','Framework'].map(f=>path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET',f,'v4.0.30319','csc.exe')).find(f=>fs.existsSync(f));
if(!csc){console.error('csc.exe (.NET Framework 4) not found');process.exit(1);}
execFileSync(csc,['/nologo','/optimize','/platform:x64','/out:'+out,src],{stdio:'inherit'});
console.log('built',out,fs.statSync(out).size,'bytes');
