from pathlib import Path
import sys,os,json,re
import pefile,struct
root=Path.cwd();out=Path(__file__).parent
os.environ['FLAGOPT']='0';os.environ['FTOL2INL']='0'
sys.path.insert(0,str(root/'work/nfsu2-web/tools'));import lift
lift._retpast=lambda:set()
src=Path('/Users/pracaai/Desktop/AA285/AA285_non_installer/System/Core.dll')
p=pefile.PE(str(src));raw=bytearray(src.read_bytes());delta=0x1000000-p.OPTIONAL_HEADER.ImageBase
for block in p.DIRECTORY_ENTRY_BASERELOC:
 for r in block.entries:
  if r.type==0:continue
  assert r.type==3
  off=p.get_offset_from_rva(r.rva);v=struct.unpack_from('<I',raw,off)[0];struct.pack_into('<I',raw,off,(v+delta)&0xffffffff)
struct.pack_into('<I',raw,p.OPTIONAL_HEADER.get_field_absolute_offset('ImageBase'),0x1000000)
(out/'core-relocated.dll').write_bytes(raw)
p=pefile.PE(str(out/'core-relocated.dll'));data=bytearray(p.get_memory_mapped_image());data.extend(b'\0'*(p.OPTIONAL_HEADER.SizeOfImage-len(data)));(out/'core.bin').write_bytes(data)
# Split discovery blocks at every discovered leader so one instruction is emitted once per function.
original=lift.Lifter.discover
splits=[]
def discover(self,*args,**kwargs):
 blocks,calls=original(self,*args,**kwargs);leaders=set(blocks)
 for start,ins in blocks.items():
  for k,i in enumerate(ins):
   if k and i.address in leaders:
    splits.append({'block':hex(start),'split':hex(i.address)});blocks[start]=ins[:k];break
 return blocks,calls
lift.Lifter.discover=discover
l=lift.Lifter(str(out/'core-relocated.dll'));entry=0x1000000+p.OPTIONAL_HEADER.AddressOfEntryPoint
constructors=[x for x in struct.unpack_from('<476I',data,0xcc000) if x]
existing={int(x,16) for x in json.loads((root/'work/constructor-probe/metadata.json').read_text())['functions']}
existing.update(int(x,16) for x in json.loads((out.parent/'core-extra/metadata.json').read_text())['functions'])
existing.update(int(x,16) for x in json.loads((out.parent/'reader/metadata.json').read_text())['functions'])
pending=[0x1048400,0x104b850,0x100f590];bodies={}
while pending:
 a=pending.pop(0)
 if a in bodies or a in existing:continue
 if len(bodies)>2000:raise RuntimeError('scope exceeded')
 code,targets=l.lift(a)
 assert 'unsupported_insn(' not in code
 labels=re.findall(r'^L_([0-9a-f]+):',code,re.M);assert len(labels)==len(set(labels))
 code=code.replace('    goto L_',f'    record_entry(0x{a:x}u);\n    goto L_',1)
 bodies[a]=code
 pending.extend(t for t in targets if l.in_text(t) and t not in bodies)
imports={hex(i.address):{'dll':d.dll.decode(),'symbol':i.name.decode() if i.name else '#'+str(i.ordinal)} for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
meta={'entry':entry,'base':0x1000000,'size':len(data),'functions':[hex(a) for a in bodies],'cfgSplits':splits,'imports':imports}
(out/'metadata.json').write_text(json.dumps(meta,indent=2))
prefix='''#include "cpu.h"
#include "../../constructor-probe/decls.inc"
#include "../core-extra/decls.inc"
#include "../reader/decls.inc"
void dispatch_indirect(CPU*,uint32_t);
void dispatch_tail(CPU*);
void record_entry(uint32_t);
uint64_t rdtsc_shim(void);
void cpuid_shim(CPU*);
#undef DISPATCH_CALL
#undef DISPATCH_TAIL
#define DISPATCH_CALL(c,t) dispatch_indirect(c,t)
#define DISPATCH_TAIL(c,t) {dispatch_indirect(c,t);return;}
'''
(out/'functions.c').write_text(prefix+'\n'.join(f'void sub_{a:08x}(CPU*);' for a in bodies)+'\n'+'\n'.join(bodies.values()))
print('functions',len(bodies),'split count',len(splits))

(out/'dispatch.inc').write_text('\n'.join(f'case 0x{a:x}u:sub_{a:08x}(c);return 1;' for a in bodies))
(out/'decls.inc').write_text('\n'.join(f'void sub_{a:08x}(CPU*);' for a in bodies))
