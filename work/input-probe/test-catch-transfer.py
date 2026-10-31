from pathlib import Path
import subprocess,tempfile
root=Path.cwd();p=root/'work/input-probe';h=(p/'harness.c').read_text()
scheduler=h[h.index('static uint32_t continuation_entry_sp'):h.index('void dispatch_tail')]
begin=h[h.index('EX("begin_pointer_catch")'):h.index('\n}',h.index('EX("begin_pointer_catch")'))+2]
source=r'''
#include "cpu.h"
#include <assert.h>
#include <stdlib.h>
#define EX(x)
static CPU state;
typedef void(*GuestFunction)(CPU*);
GuestFunction lookup_continuation(uint32_t);
GuestFunction lookup_guest(uint32_t t){return 0;}
void host_dispatch(uint32_t);
'''+scheduler+'\n'+begin+r'''
static int mode,visited;
void step(CPU*c){
 if(c->eip==10){c->esp=0x1500000-100;c->eip=20;return;}
 if(c->eip==30){assert(c->ebp==0x1500000-48+12);assert(c->esp==0x1500000-84);assert(MR32(c->ebp-32)==123);assert(MR32(0x1500000-40)==2);visited++;c->eax=40;POP32(c->eip);if(mode==2)c->esp+=4;return;}
 assert(c->eip==40);assert(c->esp==0x1500000-80);assert(MR32(0x1500000-40)==0);c->esp=0x1500000+4;c->eip=99;
}
GuestFunction lookup_continuation(uint32_t t){return t==10||t==30||t==40?step:0;}
void host_dispatch(uint32_t t){
 assert(t==20);CPU before=state;
 assert(!begin_pointer_catch(0x1500000-44,30,-32,123,2,0));assert(!memcmp(&before,&state,sizeof state));
 assert(!begin_pointer_catch(0x1500000-48,31,-32,123,2,0));assert(!memcmp(&before,&state,sizeof state));
 assert(!begin_pointer_catch(0x1500000-48,30,0,123,2,0));assert(!memcmp(&before,&state,sizeof state));
 assert(begin_pointer_catch(0x1500000-48,30,-32,123,2,0));
 assert(!begin_pointer_catch(0x1500000-48,30,-32,123,2,0));
}
int main(int argc,char**argv){mode=argc>1?atoi(argv[1]):1;state.esp=0x1500000;state.fs_base=0x1400000;MR32(state.esp)=99;MR32(state.fs_base)=0x1500000-48;MR32(0x1500000-52)=0x1500000-80;MR32(0x1500000-40)=1;
 assert(!begin_pointer_catch(0x1500000-48,30,-32,123,2,0));run_continuation(&state,10);assert(visited==1);assert(!catch_frame);assert(!continuation_entry_sp);assert(!continuation_host_boundary);return 0;}
'''
node="import {WASI} from 'node:wasi';import {readFileSync} from 'node:fs';const w=new WASI({version:'preview1',args:['test',process.argv[2]],env:{},preopens:{}});const {instance}=await WebAssembly.instantiate(readFileSync(process.argv[1]),{wasi_snapshot_preview1:w.wasiImport});w.start(instance);"
with tempfile.TemporaryDirectory(prefix='aa-catch-') as d:
 d=Path(d);(d/'test.c').write_text(source)
 subprocess.run([str(root/'work/wasi-sdk-34.0-arm64-macos/bin/clang'),'-O2','-fno-delete-null-pointer-checks','-I'+str(root/'work/nfsu2-web/runtime'),str(d/'test.c'),'-Wl,--initial-memory=33554432','-o',str(d/'test.wasm')],check=True)
 for mode in [1,2]:
  r=subprocess.run(['node','--input-type=module','-e',node,str(d/'test.wasm'),str(mode)],capture_output=True,text=True)
  assert (r.returncode==0 if mode==1 else r.returncode!=0 and 'unreachable' in r.stderr),r.stderr
print('PASS: original scheduler catch transfer, stack/state restoration, no mutation on rejected requests, nested/invalid/outside-boundary rejection and corrupt-return trap')
