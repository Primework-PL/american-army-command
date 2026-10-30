from pathlib import Path
import subprocess,tempfile
root=Path.cwd();runtime=root/'work/input-probe';clang=root/'work/wasi-sdk-34.0-arm64-macos/bin/clang'
source='''#include "cpu.h"
void sub_7c3435cb(CPU*);
static unsigned char arena[16384];
__attribute__((export_name("probe"))) uint32_t probe(uint32_t count,uint32_t has_seh){
memset(arena,0xcc,sizeof arena);CPU state={0},*c=&state;
uint32_t base=(uint32_t)(uintptr_t)arena,buf=base+1024,sp=base+8192,reg=base+128,unwind=base+256;
c->ebp=0x11223344;c->ebx=0x55667788;c->edi=0x99aabbcc;c->esi=0xddeeff00;c->esp=sp;c->fs_base=base+64;
MR32(c->fs_base)=has_seh?reg:0xffffffff;MR32(reg+12)=7;MR32(unwind+12)=11;
MR32(sp)=0x12345678;MR32(sp+4)=buf;MR32(sp+8)=count;MR32(sp+12)=unwind;MR32(sp+16)=13;
for(uint32_t i=0;i<8;i++)MR32(sp+20+4*i)=100+i;
sub_7c3435cb(c);
if(c->eax||c->esp!=sp+4||c->eip!=0x12345678||c->ebp!=0x11223344||c->ebx!=0x55667788||c->edi!=0x99aabbcc||c->esi!=0xddeeff00)return 1;
uint32_t expected[]={c->ebp,c->ebx,c->edi,c->esi,sp,0x12345678,has_seh?reg:0xffffffff,has_seh?(count==0?7:count==1?11:13):0xffffffff,0x56433230,has_seh&&count?unwind:0};
for(uint32_t i=0;i<10;i++)if(MR32(buf+4*i)!=expected[i])return 10+i;
for(uint32_t i=0;i<6;i++){uint32_t copied=has_seh&&count>2?(count-2>6?6:count-2):0;if(MR32(buf+40+4*i)!=(i<copied?100+i:0xcccccccc))return 30+i;}
if(MR32(buf-4)!=0xcccccccc||MR32(buf+64)!=0xcccccccc)return 40;
return 0;
}'''
with tempfile.TemporaryDirectory() as t:
 p=Path(t);(p/'probe.c').write_text(source)
 subprocess.run([str(clang),'-O2','-I'+str(root/'work/nfsu2-web/runtime'),'-nostartfiles','-Wl,--no-entry',str(p/'probe.c'),str(runtime/'setjmp3-native.c'),'-o',str(p/'probe.wasm')],check=True)
 js='''const fs=require('fs');(async()=>{const{instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[1]));for(const seh of [0,1])for(const n of [0,1,2,3,8,9]){const r=instance.exports.probe(n,seh);if(r)throw Error(JSON.stringify({seh,n,error:r}));}console.log('PASS: original _setjmp3 context, cdecl return, SEH/no-SEH, variadic fields, six-word clamp and memory guards');})().catch(e=>{console.error(e);process.exit(1)});'''
 subprocess.run(['node','-e',js,str(p/'probe.wasm')],check=True)
