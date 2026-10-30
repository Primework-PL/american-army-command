from pathlib import Path
import subprocess,tempfile,json
from continuation_lift import transform_function
root=Path.cwd();clang=root/'work/wasi-sdk-34.0-arm64-macos/bin/clang'
# Two mutually recursive guest functions; each frame preserves EBX on the guest
# stack, uses a distinct return address, then performs work after the call.
a='''void sub_00001000(CPU *restrict c) {
PUSH32(c->ebx);c->ebx=c->ecx;
if(c->ecx){c->ecx--;PUSH32(0x1010u); sub_00002000(c);c->eax+=c->ebx;}
POP32(c->ebx);POP32(c->eip);return;
}'''
b='''void sub_00002000(CPU *restrict c) {
PUSH32(c->ebx);c->ebx=c->ecx;
if(c->ecx){c->ecx--;{uint32_t _ct=0x1000;PUSH32(0x2010u); DISPATCH_CALL(c, _ct);}c->eax+=c->ebx;}
POP32(c->ebx);POP32(c->eip);return;
}'''
converted=[transform_function(x) for x in [a,b]]
source='''#include <stdint.h>
typedef struct{uint32_t eax,ebx,ecx,esp,eip;}CPU;
static uint32_t memory[250000];
#define PUSH32(v) (memory[--c->esp]=(v))
#define POP32(v) ((v)=memory[c->esp++])
'''+ '\n'.join(x[0] for x in converted)+'''
__attribute__((export_name("probe"))) uint32_t probe(uint32_t n){
CPU state={0,0x12345678,n,250000,0x1000},*c=&state;PUSH32(0xffffffff);
while(c->eip!=0xffffffff){switch(c->eip){
'''+''.join(''.join(f'case 0x{address:x}:' for address in addresses)+f'step_{addresses[0]:08x}(c);break;' for _,addresses in converted)+'''
default:__builtin_trap();}}
if(c->ebx!=0x12345678||c->esp!=250000||c->ecx) __builtin_trap();return c->eax;
}'''
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp);(p/'probe.c').write_text(source)
 subprocess.run([str(clang),'-O2','-nostdlib','-Wl,--no-entry',str(p/'probe.c'),'-o',str(p/'probe.wasm')],check=True)
 js='''const fs=require('fs');(async()=>{const{instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[1]));for(const n of [0,1,2,15,1000,100000]){const got=instance.exports.probe(n)>>>0,expected=(n*(n+1)/2)>>>0;if(got!==expected)throw Error(n+': '+got+' != '+expected);}console.log('PASS: 100000 guest frames, direct/indirect continuations, post-call computation, preserved EBX and balanced stack');})().catch(e=>{console.error(e);process.exit(1)});'''
 subprocess.run(['node','-e',js,str(p/'probe.wasm')],check=True)
try:transform_function(a.replace('PUSH32(0x1010u); sub_00002000(c);','sub_00002000(c);'))
except ValueError:pass
else:raise AssertionError('Unsupported call must be rejected')
from build_continuations import continuation_fingerprint
flat='''/* 00003000  inc eax */
c->eax++;
/* 00003001  ret */
POP32(c->eip); return;
}'''
split='''/* 00003000  inc eax */
c->eax++;
goto L_00003001;
L_00003001:; /* --- block --- */
    /* 00003001  ret */
POP32(c->eip); return;
}'''
assert continuation_fingerprint(flat,0x3000)==continuation_fingerprint(split,0x3000)
assert continuation_fingerprint(flat,0x3000)!=continuation_fingerprint(split.replace('c->eax++;','c->eax--;'),0x3000)
print('PASS: shared continuation block equivalence and changed-operation detection')
