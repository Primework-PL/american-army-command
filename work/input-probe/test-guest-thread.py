from pathlib import Path
import subprocess,tempfile
root=Path.cwd();probe=root/'work/input-probe'
source=r'''
#include "cpu.h"
#include <assert.h>
#include <stdlib.h>
static CPU state;
void dispatch_indirect(CPU*,uint32_t);
#include "guest-thread.h"
void dispatch_indirect(CPU*c,uint32_t target){
 assert(c==&state);assert(c->fs_base==0x1800000);assert(c->fcw==0x37f);
 assert(MR32(c->esp+4)==0x13579);assert(MR32(c->fs_base)==0xffffffff);
 MR32(0x1800100)=MR32(c->esp+4);
 c->eax=42;c->ecx=123;c->edx=456;memset(c->xmm,0xab,sizeof(c->xmm));
 POP32(c->eip);c->esp+=4;
 if(target==2)c->esp-=4;
 if(target==3)MR32(c->fs_base)=0;
 if(target==4)c->top=1;
}
int main(int argc,char**argv){
 memset(&state,0x4b,sizeof(state));state.esp=0x1550000;state.fs_base=0x1400000;
 MR32(state.fs_base)=0xffffffff;MR32(state.esp)=0x12345678;CPU saved=state;
 int mode=argc>1?atoi(argv[1]):1;
 assert(run_guest_thread(&state,mode,0x13579,0x1900000,0x1800000)==42);
 assert(memcmp(&state,&saved,sizeof(state))==0);
 assert(MR32(0x1800100)==0x13579);assert(MR32(0x1550000)==0x12345678);
 assert(MR32(0x1400000)==0xffffffff);return 0;
}
'''
node="""import {WASI} from 'node:wasi';import {readFileSync} from 'node:fs';const wasi=new WASI({version:'preview1',args:['test',process.argv[2]],env:{},preopens:{}});const {instance}=await WebAssembly.instantiate(readFileSync(process.argv[1]),{wasi_snapshot_preview1:wasi.wasiImport});wasi.start(instance);"""
with tempfile.TemporaryDirectory(prefix='aa-thread-') as directory:
 p=Path(directory);(p/'test.c').write_text(source)
 subprocess.run([str(root/'work/wasi-sdk-34.0-arm64-macos/bin/clang'),'-O2','-fno-delete-null-pointer-checks','-I'+str(root/'work/nfsu2-web/runtime'),'-I'+str(probe),str(p/'test.c'),'-Wl,--initial-memory=33554432','-o',str(p/'test.wasm')],check=True)
 for mode in [1,2,3,4]:
  r=subprocess.run(['node','--input-type=module','-e',node,str(p/'test.wasm'),str(mode)],capture_output=True,text=True)
  if mode==1:assert r.returncode==0,r.stderr
  else:assert r.returncode!=0 and 'unreachable' in r.stderr,r.stderr
print('PASS guest thread: separate stack/TEB, argument and result, full CPU restore, shared writes, ABI/SEH/x87 rejection')
