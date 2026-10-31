from pathlib import Path
import sys,os,json,re,struct,pefile
root=Path.cwd();parent=Path(__file__).parent
os.environ['FLAGOPT']='0';os.environ['FTOL2INL']='0'
# Resolve MSVC switch jump tables statically (see engine-extra/build.py).
os.environ['JTSWITCH']='1'
sys.path.insert(0,str(root/'work/nfsu2-web/tools'));import lift
lift._retpast=lambda:set()
original=lift.Lifter.discover
def discover(self,*args,**kwargs):
 blocks,calls=original(self,*args,**kwargs);leaders=set(blocks)
 for start,ins in blocks.items():
  for k,i in enumerate(ins):
   if k and i.address in leaders:blocks[start]=ins[:k];break
 return blocks,calls
lift.Lifter.discover=discover
for name,start,end in [('Window',0x4e000,0x4e01c),('WinDrv',0x63000,0x63020)]:
 out=parent/name.lower();src=Path('/Users/pracaai/Desktop/AA285/AA285_non_installer/System')/(name+'.dll');p=pefile.PE(str(src));base=p.OPTIONAL_HEADER.ImageBase
 data=bytearray(p.get_memory_mapped_image());data.extend(b'\0'*(p.OPTIONAL_HEADER.SizeOfImage-len(data)));(out/'image.bin').write_bytes(data)
 initializers=[x for x in struct.unpack_from('<'+'I'*((end-start)//4),data,start) if x];entry=base+p.OPTIONAL_HEADER.AddressOfEntryPoint
 imports={hex(i.address):{'dll':d.dll.decode(),'symbol':i.name.decode() if i.name else '#'+str(i.ordinal)} for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
 exports={}
 for x in p.DIRECTORY_ENTRY_EXPORT.symbols:
  assert not x.forwarder
  exports['#'+str(x.ordinal)]=base+x.address
  if x.name:exports[x.name.decode()]=base+x.address
 (out/'exports.json').write_text(json.dumps(exports,indent=2))
 l=lift.Lifter(str(src));iat={int(x,16) for x in imports};trampolines=[base+n for sec in p.sections if sec.Characteristics&0x20000000 for n in range(sec.VirtualAddress,sec.VirtualAddress+sec.Misc_VirtualSize-6) if data[n:n+2]==b'\xff\x25' and struct.unpack_from('<I',data,n+2)[0] in iat];pending=[entry]+initializers+trampolines+json.loads((out/'seeds.json').read_text() if (out/'seeds.json').exists() else '[]');bodies={}
 while pending:
  a=pending.pop(0)
  if a in bodies:continue
  if len(bodies)>2500:raise RuntimeError('scope exceeded')
  code,targets=l.lift(a);assert 'unsupported_insn(' not in code,hex(a)
  labels=re.findall(r'^L_([0-9a-f]+):',code,re.M);assert len(labels)==len(set(labels)),hex(a)
  if a==0x1110c7d0:code=code.replace('POP32(c->eip); c->esp += 4u; return;', 'record_entry(0xee100006u); POP32(c->eip); c->esp += 4u; return;')
  bodies[a]=code.replace('    goto L_',f'    record_entry(0x{a:x}u);\n    goto L_',1)
  pending.extend(t for t in targets if l.in_text(t) and t not in bodies)
 prefix='''#include "cpu.h"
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
 (out/'dispatch.inc').write_text('\n'.join(f'case 0x{a:x}u:sub_{a:08x}(c);return 1;' for a in bodies))
 (out/'decls.inc').write_text('\n'.join(f'void sub_{a:08x}(CPU*);' for a in bodies))
 (out/'metadata.json').write_text(json.dumps({'name':name,'base':base,'size':len(data),'entry':entry,'imports':imports,'functions':list(map(hex,bodies)),'initializers':list(map(hex,initializers))},indent=2))
 print(name,len(bodies),'functions',len(initializers),'initializers')
