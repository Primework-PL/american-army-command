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
pending=[0x3101920,0x30402a0,0x300bc40,0x3034180,0x30401d0,0x3040200,0x30402a0,0x304ec00,0x304ec40,0x304eed0,0x305ae00,0x305b170,0x305b470,0x305b7b0,0x305baf0,0x3069010,0x309f860,0x30f9ad0,0x30ff7b0,0x3100ad0,0x3100cc0,0x3112d70,0x3113160,0x3116c60,0x3120f60,0x3121b70,0x3125650,0x3125ee0,0x31329e0,0x3135930,0x3135e20,0x313c7b0,0x3145030,0x3149e00,0x314d0d0,0x3161310,0x3171220,0x3174600,0x317a090,0x317a9b0,0x317ada0,0x317c300,0x3180560,0x31880d0,0x3197890,0x319b460,0x31c6e90,0x31ca220,0x31eac20,0x31eacd0,0x31eae70,0x3217d70,0x322ce50,0x32311c0,0x3231290,0x323e230,0x323e460,0x324fbf0,0x3259f20,0x325f120,0x32649a0,0x3266d30,0x3275580,0x3276e10,0x3379128,0x3379630,0x3379638,0x3379668,0x304eed0,0x3069010,0x31880d0,0x309c470,0x30063a0,0x3008e10,0x3009580,0x3009690,0x3009c50,0x3009f20,0x300a160,0x300b560,0x300d850,0x300da30,0x300dd50,0x300de60,0x3016be0,0x301bda0,0x301dbb0,0x3029bf0,0x302a780,0x302fd50,0x3030770,0x3030860,0x3030940,0x3030e60,0x3032550,0x3033bb0,0x303ab50,0x303ad30,0x303ae20,0x303ae30,0x303b340,0x303b350,0x303b360,0x303b370,0x303b400,0x303b720,0x303b7f0,0x303b8a0,0x303dd90,0x303dda0,0x303ddb0,0x303ddc0,0x303df40,0x303df50,0x303df60,0x303df70,0x303df80,0x303df90,0x303dfa0,0x303dfb0,0x303dfc0,0x303dfd0,0x303dfe0,0x303dff0,0x303e000,0x303e010,0x303e020,0x303e030,0x303e040,0x303e050,0x303e060,0x303e070,0x303e080,0x303e090,0x303e0a0,0x303e0b0,0x303e0c0,0x303e0d0,0x303e0e0,0x303e0f0,0x303e100,0x303e110,0x303e120,0x303e130,0x303e140,0x303e150,0x303e160,0x303e170,0x303e180,0x303e190,0x303e1a0,0x303e1b0,0x303e1c0,0x303e1d0,0x303e1e0,0x303e1f0,0x303e200,0x303e210,0x303e220,0x303e230,0x303e240,0x303e250,0x303e260,0x303e270,0x303e280,0x303e7c0,0x303e880,0x303e890,0x303e8a0,0x303e8b0,0x303e8c0,0x303e8d0,0x303e970,0x303ea90,0x303ec50,0x303ef90,0x304f2c0,0x3069250,0x3069260,0x3069270,0x3069280,0x3069290,0x30692a0,0x3069970,0x3096340,0x3096350,0x3096e50,0x3096e60,0x30970f0,0x3097100,0x3099c20,0x309ad60,0x309ad70,0x309ad80,0x309ad90,0x309ada0,0x309adb0,0x309adc0,0x309add0,0x309ade0,0x309adf0,0x309ae00,0x309ae10,0x309ae20,0x309ae30,0x309ae40,0x309ae50,0x309ae60,0x309ae70,0x309ae80,0x309ae90,0x309aea0,0x309aeb0,0x309aec0,0x309aed0,0x309aee0,0x309aef0,0x309af00,0x309af10,0x309af20,0x309af30,0x309af40,0x309af50,0x309af60,0x309af70,0x309af80,0x309c1d0,0x309c1e0,0x309c1f0,0x309c200,0x309c210,0x309c220,0x309c230,0x309c240,0x309c250,0x309c260,0x309c270,0x309c280,0x309c290,0x309c2a0,0x309c2b0,0x309c2c0,0x309c2d0,0x309c2e0,0x309c2f0,0x309c300,0x309c310,0x309c320,0x309c330,0x309c340,0x309c350,0x309c360,0x309c370,0x309c380,0x309c390,0x309c3a0,0x309c3b0,0x309c3c0,0x309c3d0,0x309c3e0,0x309c3f0,0x309c400,0x309c410,0x309c420,0x309c430,0x309c440,0x309c450,0x309c460,0x309c470,0x309c480,0x309c490,0x309c4a0,0x309c4b0,0x309c4c0,0x309c4d0,0x309c4e0,0x309c4f0,0x309c500,0x309c510,0x309c520,0x309c530,0x309c540,0x309c550,0x309c560,0x309c570,0x309c580,0x309c590,0x309c5a0,0x309c5b0,0x309c5c0,0x309c5d0,0x309c5e0,0x309c5f0,0x309c600,0x309c610,0x309c620,0x309c630,0x309c640,0x309c650,0x309c660,0x309c670,0x309c680,0x309c690,0x309c6a0,0x309c6b0,0x309c6c0,0x309c6d0,0x309c6e0,0x309c6f0,0x309c700,0x309c710,0x309c720,0x309c730,0x309c740,0x309c750,0x309c760,0x309c770,0x309c780,0x309c790,0x309c970,0x309c980,0x309c990,0x309c9a0,0x309c9b0,0x309c9c0,0x309c9d0,0x309c9e0,0x309c9f0,0x309ca00,0x309ca10,0x309e3b0,0x309f850,0x30a1b10,0x30a1b20,0x30a24f0,0x30a2d30,0x30a2f10,0x30a4330,0x30a5110,0x30a5920,0x30a5930,0x30a5940,0x30a6800,0x30a6990,0x30a6ad0,0x30a6f20,0x30a7280,0x30a7490,0x30a7640,0x30aa4c0,0x30df7f0,0x309ad90,0x309c3e0,0x309c510,0x309c070,0x30a2d30,0x3174600,0x30a2f10,0x300e230,0x30306a0,0x300dd90,0x3032480,0x3029a40,0x300b040,0x300fac0,0x30a6470,0x3001ea0,0x30a5b50,0x30a6380,0x3014f10,0x3001ea0,0x3013970,0x3014940,0x3014940,0x301bcd0,0x3009c60,0x301c070,0x3030d90,0x302f820,0x3016c20,0x3009c70,0x3019920,0x302f900,0x3012ef0,0x301b820,0x3006a60,0x30165a0,0x301b460,0x3001f70,0x3019460,0x3016a10,0x3016b10,0x3017770,0x3017840,0x3017df0,0x300d950,0x302b570,0x30068c0,0x3006e70,0x301da10,0x301b390,0x30dfc10,0x314de40,0x31552c0,0x3331ad0,0x332c280,0x332c2e2,0x332c28e,0x332c272,0x332c264,0x332be49,0x33253d0,0x3325390,0x3330960,0x30d3410,0x3331df0,0x3332cf0,0x3332c50,0x3333720,0x3331b80,0x3331af0,0x3333ce0,0x3333bc0,0x33318e0,0x3331850,0x33316e0,0x3332d50,0x332584f,0x3321c40,0x30d3450,0x30d34b0,0x30d33f0,0x30064a0,0x3001e80,0x300ca30,0x3033cd0,0x300c8c0,0x3116500,0x313b5c0,0x31156d0,0x31162c0,0x3116c00,0x302af10,0x302b3a0,0x302b4a0,0x3265560,0x32649a0,0x3149e00,0x300d850,0x3266d30,0x300de60,0x300da30,0x3152940,0x302a780,0x31130e0,0x302a6b0,0x3029e40,0x30e33c0,0x313b970,0x313b960,0x313b940,0x313b930]+[0x3000000+n for n in range(0x1000,0x370000-6) if data[n:n+2]==b'\xff\x25' and struct.unpack_from('<I',data,n+2)[0] in iat]+[51019760, 51367168, 51600800, 51468304, 51019616, 51590816, 51591552, 51599520, 51618816, 51019904, 51775136, 51997776, 51245216, 51456080, 52671664, 51020048];bodies={}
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
assert all(a in bodies for a in json.loads((out/'constructor-seeds.json').read_text())), 'Missing original exported constructor translation'
assert all(a in bodies for a in json.loads((out/'asset-read-seeds.json').read_text())), 'Missing original asset-read entry translation'
print('functions',len(bodies),'split count',len(splits))

(out/'dispatch.inc').write_text('\n'.join(f'case 0x{a:x}u:sub_{a:08x}(c);return 1;' for a in bodies))
(out/'decls.inc').write_text('\n'.join(f'void sub_{a:08x}(CPU*);' for a in bodies))
