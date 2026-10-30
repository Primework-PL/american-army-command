"""Read complete, bounded PE export tables from the user's original Core/Engine DLLs."""
from pathlib import Path
import argparse,json,pefile
p=argparse.ArgumentParser(description=__doc__);p.add_argument('system_dir',type=Path);a=p.parse_args();out=Path(__file__).resolve().parent
for name,base in [('Core',0x1000000),('Engine',0x3000000)]:
 pe=pefile.PE(str(a.system_dir/(name+'.dll')),max_symbol_exports=65536)
 table=pe.DIRECTORY_ENTRY_EXPORT;named=[x for x in table.symbols if x.name]
 assert table.struct.NumberOfNames<=65536 and len(named)==table.struct.NumberOfNames, 'Incomplete named export table'
 assert len(table.symbols)==table.struct.NumberOfFunctions, 'Incomplete ordinal export table'
 exports={}
 for x in table.symbols:
  assert not x.forwarder, 'Forwarded exports require explicit resolution'
  assert 0<x.address<pe.OPTIONAL_HEADER.SizeOfImage
  exports['#'+str(x.ordinal)]=base+x.address
  if x.name:exports[x.name.decode()]=base+x.address
 (out/(name.lower()+'-exports.json')).write_text(json.dumps(exports,indent=2)+'\n')
 print(name,'names',len(named),'ordinals',len(table.symbols))
