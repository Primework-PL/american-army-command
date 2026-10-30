from pathlib import Path
import sys, subprocess, tempfile
import capstone
root = Path.cwd()
sys.path.insert(0, str(root / 'work/nfsu2-web/tools'))
import lift
from lift_extensions import install
install(lift)
decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
decoder.detail = True
lifter = lift.Lifter.__new__(lift.Lifter)
registers = ['eax','ecx','edx','ebx','esp','ebp','esi','edi']
cases = []
for destination in range(8):
    for source in range(8):
        instruction = next(decoder.disasm(bytes([0x0f,0x50,0xc0 | destination << 3 | source]),0x1000))
        lines = lifter.insn(instruction, set())
        cases.append(f'case {destination*8+source}: ' + ''.join(lines) + ' break;')
source = '''#include <stdint.h>
#include <string.h>
#include <assert.h>
typedef struct { uint32_t eax,ecx,edx,ebx,esp,ebp,esi,edi,flags; union {uint32_t u32[4];} xmm[8]; } CPU;
static void execute(CPU *c, int instruction) { switch(instruction) { CASES } }
int main(void) {
 const uint32_t patterns[]={0,0x7fffffff,0x7f800000,0x7fc00001,0x12345678};
 for(int dst=0;dst<8;dst++) for(int src=0;src<8;src++)
 for(unsigned mask=0;mask<16;mask++) for(int pattern=0;pattern<5;pattern++) {
  CPU c; memset(&c,0xa5,sizeof(c));
  for(int lane=0;lane<4;lane++) c.xmm[src].u32[lane]=patterns[pattern] | (((mask>>lane)&1u)<<31);
  CPU expected=c;
  switch(dst) { EXPECTED }
  execute(&c,dst*8+src);
  assert(memcmp(&c,&expected,sizeof(c))==0);
 }
 return 0;
}
'''.replace('CASES','\n'.join(cases)).replace('EXPECTED','\n'.join(f'case {i}: expected.{r}=mask; break;' for i,r in enumerate(registers)))
with tempfile.TemporaryDirectory(prefix='aa-movmskps-') as directory:
    path=Path(directory);(path/'test.c').write_text(source)
    subprocess.run([str(root/'work/wasi-sdk-34.0-arm64-macos/bin/clang'),'-O2','-std=c11',str(path/'test.c'),'-o',str(path/'test.wasm')],check=True)
    subprocess.run(['node','--input-type=module','-e',"import {WASI} from 'node:wasi';import {readFileSync} from 'node:fs';const wasi=new WASI({version:'preview1',args:[],env:{},preopens:{}});const {instance}=await WebAssembly.instantiate(readFileSync(process.argv[1]),{wasi_snapshot_preview1:wasi.wasiImport});wasi.start(instance);",str(path/'test.wasm')],check=True)
print('MOVMSKPS generated C: 5120 cases, all register pairs/sign masks, signed zero/NaN/Inf, full-state preservation PASS')
