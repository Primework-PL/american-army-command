from pathlib import Path
import sys,os,json,re
import pefile,struct
root=Path.cwd();out=Path(__file__).parent
os.environ['FLAGOPT']='0';os.environ['FTOL2INL']='0'
sys.path.insert(0,str(root/'work/nfsu2-web/tools'));import lift
lift._retpast=lambda:set()
src=Path('/Users/pracaai/Desktop/AA285/AA285_non_installer/System/Engine.dll')
p=pefile.PE(str(src));raw=bytearray(src.read_bytes());delta=0x3000000-p.OPTIONAL_HEADER.ImageBase
for block in p.DIRECTORY_ENTRY_BASERELOC:
 for r in block.entries:
  if r.type==0:continue
  assert r.type==3
  off=p.get_offset_from_rva(r.rva);v=struct.unpack_from('<I',raw,off)[0];struct.pack_into('<I',raw,off,(v+delta)&0xffffffff)
struct.pack_into('<I',raw,p.OPTIONAL_HEADER.get_field_absolute_offset('ImageBase'),0x3000000)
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
l=lift.Lifter(str(out/'core-relocated.dll'));entry=0x3000000+p.OPTIONAL_HEADER.AddressOfEntryPoint
existing={int(x,16) for x in json.loads((out.parent/'metadata.json').read_text())['functions']}
iat={i.address for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
pending=[0x309c510,0x309c070,0x30a2d30,0x3174600,0x30a2f10,0x300e230,0x30306a0,0x300dd90,0x3032480,0x3029a40,0x300b040,0x300fac0,0x30a6470,0x3001ea0,0x30a5b50,0x30a6380,0x3014f10,0x3001ea0,0x3013970,0x3014940,0x3014940,0x301bcd0,0x3009c60,0x301c070,0x3030d90,0x302f820,0x3016c20,0x3009c70,0x3019920,0x302f900,0x3012ef0,0x301b820,0x3006a60,0x30165a0,0x301b460,0x3001f70,0x3019460,0x3016a10,0x3016b10,0x3017770,0x3017840,0x3017df0,0x300d950,0x302b570,0x30068c0,0x3006e70,0x301da10,0x301b390,0x30dfc10,0x314de40,0x31552c0,0x3331ad0,0x332c280,0x332c2e2,0x332c28e,0x332c272,0x332c264,0x332be49,0x33253d0,0x3325390,0x3330960,0x30d3410,0x3331df0,0x3332cf0,0x3332c50,0x3333720,0x3331b80,0x3331af0,0x3333ce0,0x3333bc0,0x33318e0,0x3331850,0x33316e0,0x3332d50,0x332584f,0x3321c40,0x30d3450,0x30d34b0,0x30d33f0,0x30064a0,0x3001e80,0x300ca30,0x3033cd0,0x300c8c0,0x3116500,0x313b5c0,0x31156d0,0x31162c0,0x3116c00,0x302af10,0x302b3a0,0x302b4a0,0x3265560,0x32649a0,0x3149e00,0x300d850,0x3266d30,0x300de60,0x300da30,0x3152940,0x302a780,0x31130e0,0x302a6b0,0x3029e40,0x30e33c0,0x313b970,0x313b960,0x313b940,0x313b930]+[0x3000000+n for n in range(0x1000,0x370000-6) if data[n:n+2]==b'\xff\x25' and struct.unpack_from('<I',data,n+2)[0] in iat]+[51019760, 51367168, 51600800, 51468304, 51019616, 51590816, 51591552, 51599520, 51618816, 51019904, 51775136, 51997776, 51245216, 51456080, 52671664, 51020048];bodies={}
# Original sub_0332c250 bounds its index to 0x19 before this 26-entry jump table.
# Include every verified target; indirect branch discovery otherwise misses the cases.
karma_property_cases=struct.unpack_from('<26I',data,0x32c3e4)
assert all(0x332c264<=target<=0x332c3de for target in karma_property_cases)
pending.extend(karma_property_cases)
# Original sub_0332bc30 bounds the decremented type index to 9.
karma_default_cases=struct.unpack_from('<10I',data,0x32bf88)
assert all(0x332bcdf<=target<=0x332bf80 for target in karma_default_cases)
pending.extend(karma_default_cases)
while pending:
 a=pending.pop(0)
 if a in bodies or a in existing:continue
 if len(bodies)>8000:raise RuntimeError('scope exceeded: LoadMap translation budget 8000')
 code,targets=l.lift(a)
 assert 'unsupported_insn(' not in code
 labels=re.findall(r'^L_([0-9a-f]+):',code,re.M);assert len(labels)==len(set(labels))
 code=code.replace('    goto L_',f'    record_entry(0x{a:x}u);\n    goto L_',1)
 if a==0x31162c0:code=code.replace('POP32(c->eip); c->esp += 4u; return;', 'record_entry(0xee100005u); POP32(c->eip); c->esp += 4u; return;')
 if a==0x313fe50:code=code.replace('POP32(c->eip); return;', 'record_entry(0xee100004u); POP32(c->eip); return;')
 if a==0x3196c50:code=code.replace('POP32(c->eip); return;', 'record_entry(0xee100003u); POP32(c->eip); return;')
 if a==0x323b4b0:code=code.replace('POP32(c->eip); return;', 'record_entry(0xee100002u); POP32(c->eip); return;')
 if a==0x332e790:
  assert code.count('POP32(c->eip); c->esp += 8u; return;')==4, 'Karma loader return coverage changed'
  code=code.replace('POP32(c->eip); c->esp += 8u; return;', 'record_entry(0xee100007u); POP32(c->eip); c->esp += 8u; return;')
 bodies[a]=code
 pending.extend(t for t in targets if l.in_text(t) and t not in bodies)
imports={hex(i.address):{'dll':d.dll.decode(),'symbol':i.name.decode() if i.name else '#'+str(i.ordinal)} for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
meta={'entry':entry,'base':0x3000000,'size':len(data),'functions':[hex(a) for a in bodies],'cfgSplits':splits,'imports':imports}
(out/'metadata.json').write_text(json.dumps(meta,indent=2))
prefix='''#include "cpu.h"
#include "../decls.inc"
#include "../core-extra/decls.inc"
#include "../reader/decls.inc"
#include "../names/decls.inc"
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
