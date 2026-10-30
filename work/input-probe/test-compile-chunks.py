from compile_chunks import partition,write_chunks
from pathlib import Path
import tempfile

prefix='#include "cpu.h"\nvoid sub_03001000(CPU*);\n'
a='void sub_03001000(CPU *restrict c) {\n sub_03011000(c);\n}\n'
b='void sub_03011000(CPU *restrict c) {\n c->eax=7;\n}\n'
c='void sub_03012000(CPU *restrict c) {\n c->eax=8;\n}\n'
banner=lambda address: f'/* ===== sub_{address}  (5 insns, 1 blocks) ===== */\n'
a=banner('03001000')+a
b=banner('03011000')+b
c=banner('03012000')+c
before,addresses=partition(prefix+a+b)
after,_=partition(prefix+a+b+c)
assert addresses=={0x3001000,0x3011000}
assert before[0x300]==after[0x300]
assert b.split('\n',1)[1] in after[0x301] and c.split('\n',1)[1] in after[0x301]
assert partition(prefix+c+b+a)[0][0x300]==before[0x300]
assert 'void sub_03011000(CPU*);' in before[0x300]
assert partition(prefix+b+a)[0]==before
try:partition(prefix+a+a)
except ValueError:pass
else:raise AssertionError('Duplicate definition accepted')
with tempfile.TemporaryDirectory() as directory:
 p=Path(directory)/'functions.c';p.write_text(prefix+a+b)
 paths,_=write_chunks(p);times={x.name:x.stat().st_mtime_ns for x in paths}
 write_chunks(p)
 assert times=={x.name:x.stat().st_mtime_ns for x in paths}
 p.write_text(prefix+a+b+c);write_chunks(p)
 assert paths[0].stat().st_mtime_ns==times[paths[0].name]
print('Compile chunks: preserved bodies/references, stable ordering, unchanged files and duplicate rejection PASS')
