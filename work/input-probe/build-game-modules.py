from pathlib import Path
import sys,os,json,re,struct,pefile
root=Path.cwd();parent=Path(__file__).parent
def write_if_changed(path,text):
 if not path.exists() or path.read_text()!=text:path.write_text(text)

os.environ['FLAGOPT']='0';os.environ['FTOL2INL']='0'
# Resolve MSVC switch jump tables statically (as engine-extra/paths do); otherwise switch cases surface as
# untranslated mid-function addresses at run time.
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
sys.path.insert(0,str(parent));from lift_extensions import install,install_lock_prefix,install_alloca_probe;install(lift);install_lock_prefix(lift);install_alloca_probe(lift)
for spec in json.loads((parent/'game-modules.json').read_text()):
 name,start,end=spec['name'],spec['initializersStart'],spec['initializersEnd']
 out=parent/name.lower();out.mkdir(exist_ok=True);src=Path('/Users/pracaai/Desktop/AA285/AA285_non_installer/System')/(name+'.dll');p=pefile.PE(str(src),max_symbol_exports=65536);preferred=p.OPTIONAL_HEADER.ImageBase;base=spec['base'];delta=base-preferred
 raw=bytearray(src.read_bytes());relocations=0
 for block in p.DIRECTORY_ENTRY_BASERELOC:
  for item in block.entries:
   if item.type==0:continue
   assert item.type==3, 'Unsupported relocation type'
   off=p.get_offset_from_rva(item.rva);value=struct.unpack_from('<I',raw,off)[0];struct.pack_into('<I',raw,off,(value+delta)&0xffffffff);relocations+=1
 struct.pack_into('<I',raw,p.OPTIONAL_HEADER.get_field_absolute_offset('ImageBase'),base)
 relocated=out/'relocated.dll';relocated.write_bytes(raw);p=pefile.PE(str(relocated),max_symbol_exports=65536)
 data=bytearray(p.get_memory_mapped_image());data.extend(b'\0'*(p.OPTIONAL_HEADER.SizeOfImage-len(data)));(out/'image.bin').write_bytes(data)
 initializers=[x for x in struct.unpack_from('<'+'I'*((end-start)//4),data,start) if x];entry=base+p.OPTIONAL_HEADER.AddressOfEntryPoint
 imports={hex(i.address):{'dll':d.dll.decode(),'symbol':i.name.decode() if i.name else '#'+str(i.ordinal)} for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
 assert len([x for x in p.DIRECTORY_ENTRY_EXPORT.symbols if x.name])==p.DIRECTORY_ENTRY_EXPORT.struct.NumberOfNames
 exports={}
 for x in p.DIRECTORY_ENTRY_EXPORT.symbols:
  assert not x.forwarder
  exports['#'+str(x.ordinal)]=base+x.address
  if x.name:exports[x.name.decode()]=base+x.address
 (out/'exports.json').write_text(json.dumps(exports,indent=2))
 l=lift.Lifter(str(relocated))
 if spec.get('codeSpan'):
  # Code split over many executable sections (binkw32: one per pixel format): treat the contiguous span of all of them as text.
  spans=[(base+s.VirtualAddress,base+s.VirtualAddress+s.Misc_VirtualSize) for s in p.sections if s.Characteristics&0x20000000]
  lo,hi=min(a for a,b in spans),max(b for a,b in spans);l.TVA,l.TSZ,l.TDATA=lo,hi-lo,bytes(data[lo-base:hi-base])
 iat={int(x,16) for x in imports};trampolines=[base+n for sec in p.sections if sec.Characteristics&0x20000000 for n in range(sec.VirtualAddress,sec.VirtualAddress+sec.Misc_VirtualSize-6) if data[n:n+2]==b'\xff\x25' and struct.unpack_from('<I',data,n+2)[0] in iat];pending=[entry]+initializers+trampolines+[address for symbol,address in exports.items() if (spec.get('includeExports',False) or (spec.get('includeConstructors',False) and symbol.startswith('??0'))) and l.in_text(address)]+json.loads((out/'seeds.json').read_text() if (out/'seeds.json').exists() else '[]');bodies={}
 while pending:
  a=pending.pop(0)
  if a in bodies:continue
  if len(bodies)>spec.get('maxFunctions',2500):raise RuntimeError('scope exceeded for '+name)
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
 write_if_changed(out/'functions.c',prefix+'\n'.join(f'void sub_{a:08x}(CPU*);' for a in bodies)+'\n'+'\n'.join(bodies.values()))
 write_if_changed(out/'dispatch.inc','\n'.join(f'case 0x{a:x}u:sub_{a:08x}(c);return 1;' for a in bodies))
 write_if_changed(out/'decls.inc','\n'.join(f'void sub_{a:08x}(CPU*);' for a in bodies))
 (out/'metadata.json').write_text(json.dumps({'name':name,'initializerStyle':spec.get('initializerStyle','initterm'),'base':base,'preferredBase':preferred,'relocations':relocations,'size':len(data),'entry':entry,'imports':imports,'functions':list(map(hex,bodies)),'initializers':list(map(hex,initializers))},indent=2))
 print(name,len(bodies),'functions',len(initializers),'initializers')

for suffix in ["decls", "dispatch"]:
 write_if_changed(parent/("game-modules-"+suffix+".inc"),"\n".join('#include "'+m["name"].lower()+"/"+suffix+'.inc"' for m in json.loads((parent/"game-modules.json").read_text()) if suffix=="decls" or m["name"]!="Editor")+"\n")
