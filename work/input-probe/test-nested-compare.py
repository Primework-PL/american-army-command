from pathlib import Path
import subprocess,tempfile
root=Path.cwd();runtime=root/'work/nfsu2-web/runtime';probe=root/'work/input-probe'
source=r'''
#include "cpu.h"
#include <assert.h>
#include <stdlib.h>
#include <string.h>
static CPU state;
void dispatch_indirect(CPU*,uint32_t);
#include "nested-compare.h"
__attribute__((import_module("host"),import_name("sort"))) void host_sort(uint32_t,uint32_t,uint32_t,uint32_t);
__attribute__((export_name("compare"))) uint32_t compare_export(uint32_t target,uint32_t a,uint32_t b){return compare_nested(&state,target,a,b);}
void dispatch_indirect(CPU*c,uint32_t target){
 uint32_t left=MR32(c->esp+4),right=MR32(c->esp+8);
 int32_t a=(int32_t)MR32(left),b=(int32_t)MR32(right);
 uint32_t result=target==2?compare_nested(c,1,left,right):(uint32_t)((a>b)-(a<b));
 c->eax=result;c->ecx=123;c->edx=456;memset(c->xmm,0xcc,sizeof(c->xmm));
 MR32(0x1400010)++;
 POP32(c->eip);
 if(target==3)c->esp+=8;
 if(target==4)c->esi++;
 if(target==5)MR32(c->fs_base)=0;
}
int main(int argc,char**argv){
 memset(&state,0x4b,sizeof(state));state.esp=0x1550000;state.fs_base=0x1400000;state.top=0;
 MR32(state.fs_base)=0xffffffff;MR32(0x1400010)=0;
 CPU saved=state;int mode=argc>1?atoi(argv[1]):0;
 MR32(0x1400200)=9;MR32(0x1400204)=(uint32_t)-4;MR32(0x1400208)=3;
 if(mode){compare_nested(&state,mode,0x1400200,0x1400204);return 0;}
 assert((int32_t)compare_nested(&state,2,0x1400200,0x1400204)==1);
 assert(memcmp(&state,&saved,sizeof(state))==0);
 assert(MR32(0x1400010)==2);
 host_sort(0x1400200,3,4,1);
 assert((int32_t)MR32(0x1400200)==-4&&MR32(0x1400204)==3&&MR32(0x1400208)==9);
 assert(memcmp(&state,&saved,sizeof(state))==0);
 assert(MR32(0x1400010)>2);
 return 0;
}
'''
node="""import {WASI} from 'node:wasi';import {readFileSync} from 'node:fs';
const {sortGuestRecords}=await import(process.argv[2]);
const wasi=new WASI({version:'preview1',args:['test',process.argv[3]],env:{},preopens:{}});
let instance;const result=await WebAssembly.instantiate(readFileSync(process.argv[1]),{wasi_snapshot_preview1:wasi.wasiImport,host:{sort:(base,count,size,target)=>sortGuestRecords(new Uint8Array(instance.exports.memory.buffer),base,count,size,(a,b)=>instance.exports.compare(target,a,b)|0)}});instance=result.instance;wasi.start(instance);
"""
with tempfile.TemporaryDirectory(prefix='aa-qsort-') as directory:
 p=Path(directory);(p/'test.c').write_text(source)
 subprocess.run([str(root/'work/wasi-sdk-34.0-arm64-macos/bin/clang'),'-O2','-fno-delete-null-pointer-checks','-I'+str(runtime),'-I'+str(probe),str(p/'test.c'),'-Wl,--initial-memory=33554432','-o',str(p/'test.wasm')],check=True)
 for mode in [0,3,4,5]:
  result=subprocess.run(['node','--input-type=module','-e',node,str(p/'test.wasm'),(probe/'guest-sort.mjs').as_uri(),str(mode)],capture_output=True,text=True)
  if mode==0:assert result.returncode==0,result.stderr
  else:assert result.returncode!=0 and 'unreachable' in result.stderr,result.stderr
print('Nested cdecl comparator: WASM-host-WASM sorting, nested calls, full CPU restore and ABI violation traps PASS')
