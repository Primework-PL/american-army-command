"""Translate the original MSVCR71 context-save leaf; generated code stays local."""
from pathlib import Path
import sys,os,json
import pefile
root=Path.cwd();out=Path(__file__).parent
os.environ['FLAGOPT']='0';os.environ['FTOL2INL']='0'
sys.path.insert(0,str(root/'work/nfsu2-web/tools'));import lift
source=Path('/Users/pracaai/Desktop/AA285/AA285_non_installer/System/msvcr71.dll')
p=pefile.PE(str(source));exports={e.name.decode():e.address+p.OPTIONAL_HEADER.ImageBase for e in p.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
address=exports['_setjmp3'];assert address==0x7c3435cb
l=lift.Lifter(str(source));code,targets=l.lift(address)
assert not targets, 'Context save must remain a leaf'
assert 'unsupported_insn(' not in code
content='#include "cpu.h"\n'+code+'\n'
(out/'setjmp3-native.c').write_text(content)
(out/'setjmp3-metadata.json').write_text(json.dumps({'source':'MSVCR71.dll','export':'_setjmp3','address':address,'functions':1,'scope':'Original context save only; longjmp/unwinding remains unsupported'},indent=2))
print('Translated original _setjmp3 leaf')
